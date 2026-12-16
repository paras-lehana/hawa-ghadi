/**
 * Tests for the startup configuration: environment parsing (config.ts, llm-config.ts), the
 * outbound allow-lists that guard against SSRF, and the fail-closed self-test. Plain env records
 * only; nothing reads the real environment or the network.
 */
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isAllowedUpstream } from '../air/upstream.js';
import { loadConfig } from '../config.js';
import {
  DEFAULT_DAILY_LIMIT,
  DEFAULT_LAST_RESORT_DAILY_LIMIT,
  DEFAULT_LAST_RESORT_MODELS,
  DEFAULT_LLM_MODELS,
  DEFAULT_LLM_UPSTREAM_URL,
  isAllowedServiceUrl,
  isAllowedUpstreamUrl,
} from '../llm-config.js';
import { runSelfTest } from '../self-test.js';

const GATEWAY = {
  LLM_SERVICE_URL: 'http://llm-service:8095',
  LLM_SERVICE_KEY: 'internal-secret',
  LLM_UPSTREAM_KEY: 'upstream-secret',
} as const;

describe('loadConfig', () => {
  it('runs offline with safe defaults and the Open-Meteo upstreams when nothing is set', () => {
    const config = loadConfig({});
    expect(config).toMatchObject({
      port: 8080,
      llmService: undefined,
      llmTimeoutMs: 25_000,
      trustProxyHops: 1,
      mediaDir: undefined,
      nodeEnv: 'development',
      refused: [],
    });
    expect(Object.values(config.upstreams).every(isAllowedUpstream)).toBe(true);
    expect(config.appVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Object.isFrozen(config)).toBe(true);
  });

  it('enables the gateway with the free-tier defaults and this app as the usage ref', () => {
    const llm = loadConfig(GATEWAY).llmService;
    expect(llm).toMatchObject({
      url: GATEWAY.LLM_SERVICE_URL,
      upstreamUrl: DEFAULT_LLM_UPSTREAM_URL,
      ref: 'hawa-ghadi',
    });
    expect(llm?.models).toEqual(DEFAULT_LLM_MODELS);
    expect([...(llm?.dailyLimits.values() ?? [])]).toEqual(
      DEFAULT_LLM_MODELS.map(() => DEFAULT_DAILY_LIMIT),
    );
  });

  it('parses models and per-model daily limits, reusing the last limit for extra models', () => {
    const llm = loadConfig({
      ...GATEWAY,
      LLM_MODELS: ' m1 , ,m2,m3',
      LLM_DAILY_LIMITS: '100, 50',
    }).llmService;
    expect(llm?.models).toEqual(['m1', 'm2', 'm3']);
    expect(Object.fromEntries(llm?.dailyLimits ?? [])).toEqual({ m1: 100, m2: 50, m3: 50 });
  });

  it('reads backup keys without repeats, the direct path switch and the last resort', () => {
    expect(loadConfig(GATEWAY).llmService).toMatchObject({
      backupKeys: [],
      directFallback: true,
      lastResort: undefined,
    });
    const llm = loadConfig({
      ...GATEWAY,
      LLM_BACKUP_KEYS: 'k2, upstream-secret, k2,k3',
      LLM_DIRECT_FALLBACK: 'off',
      LLM_LAST_RESORT: 'parse-ai',
    }).llmService;
    expect(llm).toMatchObject({ backupKeys: ['k2', 'k3'], directFallback: false });
    expect(llm?.lastResort).toEqual({
      endpoint: 'parse-ai',
      models: DEFAULT_LAST_RESORT_MODELS,
      dailyLimit: DEFAULT_LAST_RESORT_DAILY_LIMIT,
    });
    const custom = {
      ...GATEWAY,
      LLM_LAST_RESORT: 'x',
      LLM_LAST_RESORT_MODELS: 'v1',
      LLM_LAST_RESORT_DAILY_LIMIT: '9',
    };
    expect(loadConfig(custom).llmService?.lastResort).toEqual({
      endpoint: 'x',
      models: ['v1'],
      dailyLimit: 9,
    });
    expect(() => loadConfig({ ...GATEWAY, LLM_LAST_RESORT: '../byok' })).toThrow();
  });

  it('leaves Google off by default: no key, heatmap off, the default daily caps', () => {
    expect(loadConfig({}).googleMaps).toEqual({
      apiKey: undefined,
      heatmap: false,
      placesDailyLimit: 400,
      heatmapDailyLimit: 600,
    });
    expect(loadConfig({ GOOGLE_MAPS_API_KEY: '  ' }).googleMaps.apiKey).toBeUndefined();
  });

  it('reads the Google key, the heatmap switch and both daily caps', () => {
    const google = loadConfig({
      GOOGLE_MAPS_API_KEY: ' maps-key ',
      GOOGLE_HEATMAP: 'on',
      GOOGLE_PLACES_DAILY_LIMIT: '50',
      GOOGLE_HEATMAP_DAILY_LIMIT: '70',
    }).googleMaps;
    expect(google).toEqual({
      apiKey: 'maps-key',
      heatmap: true,
      placesDailyLimit: 50,
      heatmapDailyLimit: 70,
    });
    expect(Object.isFrozen(google)).toBe(true);
  });

  it.each([
    ['a port out of range', { PORT: '70000' }],
    ['too many proxy hops', { TRUST_PROXY_HOPS: '6' }],
    ['a non-numeric daily limit', { ...GATEWAY, LLM_DAILY_LIMITS: 'lots' }],
    ['an unknown NODE_ENV', { NODE_ENV: 'staging' }],
    ['a heatmap switch that is neither on nor off', { GOOGLE_HEATMAP: 'yes' }],
    ['a zero Google cap', { GOOGLE_PLACES_DAILY_LIMIT: '0' }],
    ['a non-numeric Google cap', { GOOGLE_HEATMAP_DAILY_LIMIT: 'lots' }],
    ['a relative media folder', { MEDIA_DIR: 'media' }],
  ])('throws at startup for %s', (_label, env) => {
    expect(() => loadConfig(env)).toThrow();
  });

  it('takes an absolute MEDIA_DIR as it is, and a blank one as no media at all', () => {
    const dir = join(tmpdir(), 'hawa-ghadi-media');
    expect(loadConfig({ MEDIA_DIR: ` ${dir} ` }).mediaDir).toBe(dir);
    expect(loadConfig({ MEDIA_DIR: '   ' }).mediaDir).toBeUndefined();
  });
});

describe('outbound allow-lists', () => {
  it.each(['https://llm.lehana.in', 'https://llm.lehana.in/', 'http://llm-service:8095'])(
    'allows the gateway %s',
    (url) => {
      expect(isAllowedServiceUrl(url)).toBe(true);
    },
  );

  it.each([
    'http://llm.lehana.in',
    'https://llm.lehana.in/byok',
    'https://llm.lehana.in?next=evil',
    'https://user:pass@llm.lehana.in',
    'https://llm.lehana.in.evil.example',
    'http://169.254.169.254',
    'not a url',
  ])('refuses the gateway %s', (url) => {
    expect(isAllowedServiceUrl(url)).toBe(false);
  });

  it('accepts only the Gemini API endpoint as the model upstream', () => {
    expect(isAllowedUpstreamUrl(`${DEFAULT_LLM_UPSTREAM_URL}/`)).toBe(true);
    expect(isAllowedUpstreamUrl('https://relay.example/v1')).toBe(false);
  });

  it.each([
    ['http://air-quality-api.open-meteo.com/v1/air-quality', false],
    ['https://air-quality-api.open-meteo.com:8443/v1/air-quality', false],
    ['https://x@geocoding-api.open-meteo.com/v1/search', false],
    ['https://api.open-meteo.com/v1/forecast', false],
    ['nonsense', false],
    ['https://geocoding-api.open-meteo.com/v1/search?name=Pune', true],
    ['https://places.googleapis.com/v1/places:autocomplete', true],
    ['https://airquality.googleapis.com/v1/mapTypes/UAQI_RED_GREEN/heatmapTiles/6/45/27', true],
    ['https://maps.googleapis.com/maps/api/js', false],
    ['http://places.googleapis.com/v1/places/x', false],
  ])('outbound upstream %s allowed: %s', (url, allowed) => {
    expect(isAllowedUpstream(url)).toBe(allowed);
  });

  it('turns the gateway off and names the refused variables, never their values', () => {
    const config = loadConfig({
      ...GATEWAY,
      LLM_SERVICE_URL: 'https://evil.example',
      LLM_UPSTREAM_URL: 'https://relay.example/v1',
    });
    expect(config.llmService).toBeUndefined();
    expect(config.refused.map((setting) => setting.name)).toEqual([
      'LLM_SERVICE_URL',
      'LLM_UPSTREAM_URL',
    ]);
    expect(JSON.stringify(config.refused)).not.toMatch(/evil|relay/);
  });

  it('refuses an incomplete gateway (a key without its URL)', () => {
    const config = loadConfig({ LLM_SERVICE_KEY: 'internal-secret' });
    expect(config.refused.map((setting) => setting.name)).toEqual(['LLM_SERVICE_URL']);
  });
});

describe('startup self-test', () => {
  const bad = { ...GATEWAY, LLM_SERVICE_URL: 'https://evil.example' };

  it('refuses to start in production when an outbound setting was refused', () => {
    const result = runSelfTest(loadConfig({ ...bad, NODE_ENV: 'production' }));
    expect(result).toEqual({
      decision: 'refuse',
      problems: ['LLM_SERVICE_URL is not on the outbound allow-list; AI features stay offline.'],
    });
  });

  it('names every refused setting, refusing in production and only warning in development', () => {
    const env = { ...bad, LLM_UPSTREAM_URL: 'https://relay.example/v1' };
    const problems = [
      'LLM_SERVICE_URL is not on the outbound allow-list; AI features stay offline.',
      'LLM_UPSTREAM_URL is not the Gemini API endpoint; AI features stay offline.',
    ];
    expect(runSelfTest(loadConfig({ ...env, NODE_ENV: 'production' }))).toEqual({
      decision: 'refuse',
      problems,
    });
    expect(runSelfTest(loadConfig(env))).toEqual({ decision: 'start', problems });
  });

  it('starts cleanly in production with a valid gateway or with no gateway at all', () => {
    const clean = { decision: 'start', problems: [] };
    expect(runSelfTest(loadConfig({ ...GATEWAY, NODE_ENV: 'production' }))).toEqual(clean);
    expect(runSelfTest(loadConfig({ NODE_ENV: 'production' }))).toEqual(clean);
    expect(runSelfTest(loadConfig(bad)).decision).toBe('start');
  });
});
