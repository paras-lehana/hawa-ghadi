/**
 * Tests for what every route shares: health, the Google services catalog, the error envelope, body
 * limits, security headers, request ids, rate limiting and static web serving. Expected values come
 * from core or the test config.
 */
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { GOOGLE_SERVICES } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createJsonLogger } from '../logger.js';
import { AI_REQUESTS_PER_MINUTE, assembleApp } from '../server.js';
import { type HealthReport, createServices } from '../services/compose.js';
import { type GenAiClient, createOfflineGenAiClient } from '../services/genai-client.js';
import { MINUTE_MS } from '../time.js';
import { GOOGLE_TEST_KEY, googleMaps } from './google-fakes.js';
import {
  SECRETS,
  TEST_MODELS,
  TODAY,
  household,
  makeApp,
  makeConfig,
  replyWith,
} from './helpers.js';

/** Just over the 64 kb JSON limit. */
const OVERSIZE_CHARS = 70 * 1024;

describe('health and catalog', () => {
  it('reports status, version, offline AI, the primary air source and the basic maps', async () => {
    const res = await request(makeApp().app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      version: '9.9.9',
      ai: { configured: false, models: [] },
      air: { source: 'cams-forecast' },
      maps: { places: 'basic', heatmap: false },
    });
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('reports Google place suggestions with a key, and heatmap tiles only when switched on too', async () => {
    const health = async (google: ReturnType<typeof googleMaps>) =>
      (await request(makeApp({ config: { googleMaps: google } }).app).get('/api/health')).body.maps;
    expect(await health(googleMaps())).toEqual({ places: 'google', heatmap: false });
    expect(await health(googleMaps({ heatmap: true }))).toEqual({
      places: 'google',
      heatmap: true,
    });
  });

  it('names the models when the gateway client is configured', async () => {
    const res = await request(makeApp({ script: replyWith({}) }).app).get('/api/health');
    expect(res.body.ai).toEqual({ configured: true, models: [...TEST_MODELS] });
  });

  it('serves the report of whichever services it is given', async () => {
    const report: HealthReport = {
      status: 'ok',
      version: '0.0.1-fake',
      ai: { configured: false, models: [] },
      air: { source: 'typical-winter-day' },
      maps: { places: 'basic', heatmap: false },
    };
    const deps = {
      genai: createOfflineGenAiClient(),
      fetch: () => Promise.reject(new Error('no network in this test')),
      now: Date.now,
      logger: createJsonLogger(() => undefined),
      newRequestId: () => 'fake-request',
    };
    const services = { ...createServices(makeConfig(), deps), health: () => report };
    const res = await request(assembleApp(makeConfig(), services, deps)).get('/api/health');
    expect(res.body).toEqual(report);
  });

  it('serves the core catalog and health with variable names but no secret values', async () => {
    const { app } = makeApp({ script: replyWith({}), config: { googleMaps: googleMaps() } });
    const res = await request(app).get('/api/google/services');
    expect(res.body).toEqual({ services: JSON.parse(JSON.stringify(GOOGLE_SERVICES)) });
    const served = `${res.text}${(await request(app).get('/api/health')).text}`;
    for (const secret of [...Object.values(SECRETS), GOOGLE_TEST_KEY]) {
      expect(served).not.toContain(secret);
    }
  });
});

describe('error envelope', () => {
  it('returns 400 without echoing any input', async () => {
    const marker = 'INJECTED<script>alert(1)</script>';
    const res = await request(makeApp().app)
      .post('/api/ai/explain')
      .send({ household: { ...household(), [marker]: true }, day: 'today', today: TODAY });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(res.text).not.toContain('INJECTED');
  });

  it('rejects malformed JSON and bodies over 64 kb with the envelope', async () => {
    const { app } = makeApp();
    const broken = await request(app)
      .post('/api/ai/ask')
      .set('Content-Type', 'application/json')
      .send('{"x":');
    expect([broken.status, broken.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
    const big = await request(app)
      .post('/api/ai/read-profile')
      .send({ text: 'x'.repeat(OVERSIZE_CHARS), language: 'en' });
    expect([big.status, big.body.error.code]).toEqual([413, 'PAYLOAD_TOO_LARGE']);
  });

  it('returns a 404 envelope for unknown API routes and non-GET requests outside the API', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: { code: 'NOT_FOUND', message: expect.any(String) } });
    expect((await request(app).post('/somewhere')).status).toBe(404);
  });

  it('turns unexpected exceptions into a generic 500 without leaking details', async () => {
    const throwing: GenAiClient = {
      configured: true,
      models: ['broken'],
      generateJson: () => Promise.reject(new Error('internal stack detail')),
    };
    const { app, logs } = makeApp({ genai: throwing });
    const res = await request(app)
      .post('/api/ai/read-profile')
      .send({ text: 'Dadi ko asthma hai', language: 'en' });
    expect([res.status, res.body.error.code]).toEqual([500, 'INTERNAL']);
    expect(res.text).not.toContain('internal stack detail');
    expect(logs.some((line) => line.includes('"severity":"ERROR"'))).toBe(true);
  });
});

describe('security headers and request ids', () => {
  it('upgrades plain-http sub-resources in production only', async () => {
    const res = await request(makeApp({ config: { nodeEnv: 'production' } }).app).get(
      '/api/health',
    );
    expect(String(res.headers['content-security-policy'])).toContain('upgrade-insecure-requests');
  });

  it('sends a strict CSP, hardening headers and geolocation for this origin only', async () => {
    const res = await request(makeApp().app).get('/api/health');
    const csp = String(res.headers['content-security-policy']);
    for (const directive of [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self'",
      "frame-ancestors 'none'",
      "frame-src 'none'",
      "worker-src 'none'",
      "script-src-attr 'none'",
      "manifest-src 'self'",
    ]) {
      expect(csp).toContain(directive);
    }
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('upgrade-insecure-requests');
    // The air map's CARTO base tiles are the one outside origin, and only as images.
    const directives = csp.split(';').map((directive) => directive.trim());
    expect(directives).toContain("img-src 'self' data: https://*.basemaps.cartocdn.com");
    expect(directives).toContain("connect-src 'self'");
    expect(csp.match(/cartocdn/g)).toHaveLength(1);
    expect(res.headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(res.headers['strict-transport-security']).toContain('preload');
    expect(res.headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(res.headers['permissions-policy']).toContain('geolocation=(self)');
    expect(res.headers['permissions-policy']).toContain('camera=()');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('echoes a safe inbound request id, replaces an unsafe one, and logs without the IP', async () => {
    const { app, logs } = makeApp();
    const kept = await request(app).get('/api/health').set('X-Request-Id', 'trace-ABC-123');
    expect(kept.headers['x-request-id']).toBe('trace-ABC-123');
    const replaced = await request(app).get('/api/health').set('X-Request-Id', 'bad id;<script>');
    expect(replaced.headers['x-request-id']).toMatch(/^test-request-\d+$/);
    const line = logs.find((entry) => entry.includes('"requestId":"trace-ABC-123"'));
    expect(line).toContain('"route":"/api/health"');
    expect(line).toContain('"clientSource":"direct"');
    expect(logs.join('\n')).not.toContain('127.0.0.1');
  });
});

describe('rate limiting', () => {
  it('returns 429 with Retry-After once the AI bucket is empty, and refills with time', async () => {
    const { app, clock } = makeApp();
    const statuses: number[] = [];
    for (let i = 0; i <= AI_REQUESTS_PER_MINUTE; i += 1)
      statuses.push((await request(app).post('/api/ai/ask').send({})).status);
    expect(statuses.slice(0, AI_REQUESTS_PER_MINUTE).every((status) => status === 400)).toBe(true);
    const limited = await request(app).post('/api/ai/ask').send({});
    expect(limited.status).toBe(429);
    expect(Number(limited.headers['retry-after'])).toBeGreaterThan(0);
    clock.advance(2 * MINUTE_MS);
    expect((await request(app).post('/api/ai/ask').send({})).status).toBe(400);
  });
});

/** A temporary web build: index.html and one hashed asset. */
function webBuild(): { readonly dir: string; readonly html: string } {
  const dir = mkdtempSync(join(tmpdir(), 'hawa-ghadi-web-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><title>Hawa Ghadi</title><div id="root"></div>',
  );
  writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'export {};');
  return { dir, html: readFileSync(join(dir, 'index.html'), 'utf8') };
}

describe('static web', () => {
  it('serves the shell for client routes with no-cache, revalidates with 304 and marks assets immutable', async () => {
    const web = webBuild();
    const { app } = makeApp({ config: { webDistDir: web.dir } });
    rmSync(join(web.dir, 'index.html'));
    const page = await request(app).get('/plan');
    expect([page.status, page.text, page.headers['cache-control']]).toEqual([
      200,
      web.html,
      'no-cache',
    ]);
    const again = await request(app)
      .get('/about')
      .set('If-None-Match', String(page.headers['etag']));
    expect(again.status).toBe(304);
    const asset = await request(app).get('/assets/app-abc123.js');
    expect(asset.headers['cache-control']).toContain('immutable');
    expect((await request(app).post('/plan')).status).toBe(404);
    expect((await request(app).get('/api/nope')).headers['content-type']).toContain(
      'application/json',
    );
  });

  it('answers navigations with the 404 envelope when there is no web build', async () => {
    const res = await request(makeApp().app).get('/');
    expect([res.status, res.body.error.code]).toEqual([404, 'NOT_FOUND']);
  });
});
