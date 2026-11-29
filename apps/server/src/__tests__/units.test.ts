/**
 * Tests for the small building blocks: the LRU cache, provenance tracking, local dates, the
 * concurrency gate, the rate limiter's sweep, the server-clock check and cell snapping.
 *
 * Responsibility: pin each block's contract in isolation. Boundary: pure calls with a fake clock;
 * the one Express case runs the real limiter through supertest.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { snapToCell } from '../air/air-service.js';
import { createRateLimiter } from '../middleware/rate-limit.js';
import { createConcurrencyGate } from '../services/gated-genai.js';
import { createLruCache } from '../services/lru-cache.js';
import { RULES_ENGINE, createProvenanceTracker } from '../services/provenance.js';
import { isTimeZone, localDate } from '../time.js';
import { createFakeClock } from './helpers.js';

describe('LRU cache', () => {
  it('expires entries, honours a per-entry TTL and evicts the least recently used', () => {
    const clock = createFakeClock();
    const cache = createLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });
    cache.set('a', 1);
    cache.set('b', 2, 10);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3);
    expect([cache.get('b'), cache.get('a'), cache.size]).toEqual([undefined, 1, 2]);
    clock.advance(100);
    expect([cache.get('a'), cache.get('missing')]).toEqual([undefined, undefined]);
  });
});

describe('provenance tracker', () => {
  it('records model, rules and cache steps, and a reason only on an offline answer', () => {
    const clock = createFakeClock();
    const tracker = createProvenanceTracker(clock.now);
    const started = clock.now();
    clock.advance(5);
    tracker.rules('plan-engine', started);
    tracker.model('explain', 'model-a', 12.4);
    tracker.cacheHit(
      { mode: 'gemini', models: ['model-a', 'model-b'], latencyMs: 1, steps: [] },
      clock.now(),
    );
    tracker.fallback('daily_quota');
    expect(tracker.build('gemini')).toEqual({
      mode: 'gemini',
      models: ['model-a', 'model-b'],
      latencyMs: 5,
      steps: [
        { name: 'plan-engine', engine: RULES_ENGINE, ms: 5 },
        { name: 'explain', engine: 'model-a', ms: 12 },
        { name: 'cache-hit', engine: 'cache', ms: 0 },
      ],
    });
    expect(tracker.build('offline').reason).toBe('daily_quota');
  });
});

describe('local dates and cells', () => {
  it('formats dates per zone, recognises zones and counts days', () => {
    const at = Date.UTC(2026, 10, 18, 18, 42);
    expect([localDate(at, 'Asia/Kolkata'), localDate(at, 'America/Los_Angeles')]).toEqual([
      '2026-11-19',
      '2026-11-18',
    ]);
    expect([isTimeZone('Asia/Kolkata'), isTimeZone('Mars/Olympus')]).toEqual([true, false]);
  });

  it('snaps coordinates to the 0.1° cell centre', () => {
    expect(snapToCell(28.6139, 77.209)).toEqual({ lat: 28.6, lon: 77.2 });
    expect(snapToCell(12.9716, 77.5946)).toEqual({ lat: 13, lon: 77.6 });
  });
});

describe('concurrency gate', () => {
  it('rejects beyond the cap and frees the slot when a task fails', async () => {
    const gate = createConcurrencyGate(1);
    let release = (): void => undefined;
    const held = gate.run(
      () =>
        new Promise<Result<number>>((resolve) => {
          release = () => resolve(ok(1));
        }),
    );
    const rejected = await gate.run(() => Promise.resolve(ok(2)));
    expect(rejected.ok ? 'ok' : rejected.error.code).toBe('RATE_LIMITED');
    release();
    expect(await held).toEqual(ok(1));
    await expect(gate.run(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    const failed = err(appError('INTERNAL'));
    expect(await gate.run(() => Promise.resolve(failed))).toEqual(failed);
    expect(gate.inFlight).toBe(0);
  });
});

describe('rate limiter', () => {
  it('forgets idle buckets after a window without changing behaviour', async () => {
    const clock = createFakeClock();
    const app = express();
    app.use(createRateLimiter({ perMinute: 1, now: clock.now, keyOf: () => 'one' }));
    app.get('/', (_req, res) => {
      res.send('ok');
    });
    expect((await request(app).get('/')).status).toBe(200);
    expect((await request(app).get('/')).status).toBe(429);
    clock.advance(2 * 60_000);
    expect((await request(app).get('/')).status).toBe(200);
  });

  it('tracks at most maxBuckets clients: a new one waits for the sweep, known ones carry on', async () => {
    const clock = createFakeClock();
    const app = express();
    app.use(
      createRateLimiter({
        perMinute: 5,
        now: clock.now,
        keyOf: (req) => req.get('x-client') ?? 'none',
        maxBuckets: 2,
      }),
    );
    app.get('/', (_req, res) => {
      res.send('ok');
    });
    const as = (client: string) => request(app).get('/').set('x-client', client);
    expect([(await as('a')).status, (await as('b')).status]).toEqual([200, 200]);
    const refused = await as('c');
    expect([refused.status, refused.headers['retry-after']]).toEqual([429, '60']);
    expect((await as('a')).status).toBe(200);
    clock.advance(60_000);
    expect((await as('c')).status).toBe(200);
  });
});
