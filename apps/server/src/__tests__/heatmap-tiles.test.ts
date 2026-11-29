/**
 * Tests for GET /api/air/heatmap/:z/:x/:y (Google's Air Quality heatmap tiles through the server):
 * off unless switched on with a key, the PNG check, an hour of caching on the server and in
 * browsers, shared concurrent fetches, the daily cap, tile validation, and a key that never leaves
 * the server.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  HEATMAP_OFF_MESSAGE,
  HEATMAP_SPENT_MESSAGE,
  HEATMAP_UNAVAILABLE_MESSAGE,
} from '../maps/heatmap-tiles.js';
import { MINUTE_MS } from '../time.js';
import { GOOGLE_TEST_KEY, googleMaps, image, pngBytes } from './google-fakes.js';
import { type Upstream, json, makeApp } from './helpers.js';

const TILE = '/api/air/heatmap/10/730/420';
const PNG = pngBytes(1, 2, 3);
const DAY_MS = 24 * 60 * MINUTE_MS;

/** The app with tiles switched on and the test key; Google answers through `upstream`. */
function tilesOn(upstream: Upstream = () => image(PNG), caps: { heatmapDailyLimit?: number } = {}) {
  return makeApp({ config: { googleMaps: googleMaps({ heatmap: true, ...caps }) }, upstream });
}

describe('GET /api/air/heatmap while switched off', () => {
  it.each([
    ['there is no key', makeApp()],
    ['the switch is off', makeApp({ config: { googleMaps: googleMaps() } })],
  ])('answers 404 when %s, and /api/health says tiles are off', async (_label, { app, urls }) => {
    const res = await request(app).get(TILE);
    expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
      404,
      'NOT_FOUND',
      HEATMAP_OFF_MESSAGE,
    ]);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(urls).toHaveLength(0);
    expect((await request(app).get('/api/health')).body.maps.heatmap).toBe(false);
  });
});

describe('GET /api/air/heatmap while switched on', () => {
  it('fetches the tile from Google with the key and serves the PNG for an hour', async () => {
    const { app, urls } = tilesOn();
    const res = await request(app).get(TILE);
    expect([res.status, res.headers['content-type'], res.headers['cache-control']]).toEqual([
      200,
      'image/png',
      'public, max-age=3600',
    ]);
    expect(res.body).toEqual(Buffer.from(PNG));
    expect(urls[0]?.origin + (urls[0]?.pathname ?? '')).toBe(
      'https://airquality.googleapis.com/v1/mapTypes/UAQI_RED_GREEN/heatmapTiles/10/730/420',
    );
    expect(urls[0]?.searchParams.get('key')).toBe(GOOGLE_TEST_KEY);
    expect((await request(app).get('/api/health')).body.maps.heatmap).toBe(true);
  });

  it('keeps a tile on the server for an hour and shares concurrent fetches of one tile', async () => {
    const { app, clock, urls } = tilesOn();
    await Promise.all([request(app).get(TILE), request(app).get(TILE)]);
    expect(urls).toHaveLength(1);
    clock.advance(59 * MINUTE_MS);
    expect((await request(app).get(TILE)).status).toBe(200);
    expect(urls).toHaveLength(1);
    clock.advance(2 * MINUTE_MS);
    await request(app).get(TILE);
    expect(urls).toHaveLength(2);
  });

  it.each([
    ['a reply that is not a PNG', () => json({ error: 'not an image' }), 'image is not a PNG'],
    ['a refused key', () => image(pngBytes(), 403), 'upstream status 403'],
  ])('answers 502 for %s, keeps nothing and logs why without the key', async (_l, answer, hint) => {
    const { app, logs, urls } = tilesOn(answer);
    const res = await request(app).get(TILE);
    expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
      502,
      'UPSTREAM_FAILURE',
      HEATMAP_UNAVAILABLE_MESSAGE,
    ]);
    await request(app).get(TILE);
    expect(urls).toHaveLength(2);
    expect(logs.some((line) => line.includes(hint))).toBe(true);
    expect(`${res.text}${logs.join('\n')}`).not.toContain(GOOGLE_TEST_KEY);
  });

  it('stops fetching once the daily cap is spent, still serves kept tiles, and starts again the next day', async () => {
    const { app, clock, urls } = tilesOn(() => image(PNG), { heatmapDailyLimit: 1 });
    expect((await request(app).get(TILE)).status).toBe(200);
    const spent = await request(app).get('/api/air/heatmap/10/731/420');
    expect([spent.status, spent.body.error.code, spent.body.error.message]).toEqual([
      503,
      'UNAVAILABLE',
      HEATMAP_SPENT_MESSAGE,
    ]);
    expect((await request(app).get(TILE)).status).toBe(200);
    expect(urls).toHaveLength(1);
    clock.advance(DAY_MS);
    expect((await request(app).get('/api/air/heatmap/10/731/420')).status).toBe(200);
  });

  it.each([
    '/api/air/heatmap/5/1/1',
    '/api/air/heatmap/17/1/1',
    '/api/air/heatmap/10/1024/0',
    '/api/air/heatmap/10/0/-1',
    '/api/air/heatmap/10/a/0',
    '/api/air/heatmap/10/1.5/0',
  ])('rejects %s with 400 before calling Google', async (path) => {
    const { app, urls } = tilesOn();
    const res = await request(app).get(path);
    expect([res.status, res.body.error.code, urls.length]).toEqual([400, 'VALIDATION_FAILED', 0]);
  });
});
