/**
 * Tests for GET /api/air/grid: the 7 × 7 grid around a place from ONE recorded Open-Meteo call,
 * each cell rated by core, cached per centre for 30 minutes and shared by concurrent requests,
 * refused outside India, and a 502 (never an invented map) when the reply is unusable. Expected
 * values come from the fixture through core.
 */
import { CELL_STEP_DEG, airGridSchema, gridAround, gridCell, snapToCell } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { OUTSIDE_INDIA_MESSAGE } from '../air/air-service.js';
import { AIR_GRID_UNAVAILABLE_MESSAGE } from '../maps/air-grid.js';
import { MINUTE_MS } from '../time.js';
import { GRID_FIXTURE, type Upstream, json, makeApp, recordedUpstream } from './helpers.js';

const DELHI = { lat: 28.6139, lon: 77.209 };
const GRID = `/api/air/grid?lat=${DELHI.lat}&lon=${DELHI.lon}`;

const recorded = z
  .array(z.object({ current: z.object({ time: z.string(), pm2_5: z.number(), pm10: z.number() }) }))
  .parse(GRID_FIXTURE);

/** An upstream whose grid call (the one asking for `current`) answers `answer`. */
function gridAnswers(answer: () => Promise<Response>): Upstream {
  return (url) => (url.searchParams.has('current') ? answer() : recordedUpstream(url));
}

/** The recording with the first `count` cells' PM2.5 replaced by `value`. */
function withPm25(value: number | null, count: number): unknown {
  return recorded.map((cell, index) =>
    index < count ? { current: { ...cell.current, pm2_5: value } } : cell,
  );
}

describe('GET /api/air/grid', () => {
  it('asks Open-Meteo once for the 49 cells around the snapped centre and rates each with core', async () => {
    const { app, urls } = makeApp({ upstream: gridAnswers(() => json(GRID_FIXTURE)) });
    const grid = airGridSchema.parse((await request(app).get(GRID)).body);
    const cells = gridAround(snapToCell(DELHI.lat, DELHI.lon));
    expect(grid.cells).toEqual(
      cells.map((cell, index) =>
        gridCell(cell, recorded[index]?.current.pm2_5 ?? 0, recorded[index]?.current.pm10 ?? 0),
      ),
    );
    expect([grid.hour, grid.stepDeg, grid.cells.length]).toEqual([
      recorded[0]?.current.time,
      CELL_STEP_DEG,
      49,
    ]);
    expect(Object.fromEntries(urls[0]?.searchParams ?? [])).toEqual({
      latitude: cells.map((cell) => cell.lat).join(','),
      longitude: cells.map((cell) => cell.lon).join(','),
      current: 'pm2_5,pm10',
      timezone: 'auto',
    });
    // The same Open-Meteo and CAMS credit as the forecast itself.
    const air = await request(app).get(`/api/air?lat=${DELHI.lat}&lon=${DELHI.lon}`);
    expect(grid.attribution).toBe(air.body.attribution);
  });

  it('serves one centre from cache for 30 minutes, to concurrent requests too', async () => {
    const { app, clock, urls } = makeApp({ upstream: gridAnswers(() => json(GRID_FIXTURE)) });
    await Promise.all([
      request(app).get(GRID),
      request(app).get('/api/air/grid?lat=28.64&lon=77.18'),
    ]);
    expect(urls).toHaveLength(1);
    clock.advance(29 * MINUTE_MS);
    await request(app).get(GRID);
    expect(urls).toHaveLength(1);
    clock.advance(2 * MINUTE_MS);
    await request(app).get(GRID);
    expect(urls).toHaveLength(2);
  });

  it.each([
    ['a gap', withPm25(null, 1), 48],
    ['an out-of-range value', withPm25(-5, 2), 47],
  ])('leaves out cells whose PM2.5 is %s', async (_label, reply, kept) => {
    const { app } = makeApp({ upstream: gridAnswers(() => json(reply)) });
    expect(airGridSchema.parse((await request(app).get(GRID)).body).cells).toHaveLength(kept);
  });

  it.each([
    ['no cell with PM2.5', () => json(withPm25(null, 49))],
    ['a reply of the wrong length', () => json(recorded.slice(1))],
    ['a 500', () => json({ reason: 'down' }, 500)],
    ['a network error', () => Promise.reject(new Error('ECONNRESET'))],
  ])('answers 502 on %s and keeps nothing', async (_label, answer) => {
    const { app, urls } = makeApp({ upstream: gridAnswers(answer) });
    const res = await request(app).get(GRID);
    expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
      502,
      'UPSTREAM_FAILURE',
      AIR_GRID_UNAVAILABLE_MESSAGE,
    ]);
    await request(app).get(GRID);
    expect(urls).toHaveLength(2);
  });

  it('refuses a place outside India before any upstream call', async () => {
    const { app, urls } = makeApp();
    const res = await request(app).get('/api/air/grid?lat=51.5&lon=-0.12');
    expect([res.status, res.body.error.message, urls.length]).toEqual([
      400,
      OUTSIDE_INDIA_MESSAGE,
      0,
    ]);
  });

  it.each([
    '/api/air/grid?lat=200&lon=77',
    '/api/air/grid?lat=28.6',
    '/api/air/grid?lat=1&lon=2&x=3',
  ])('rejects %s with 400', async (path) => {
    const res = await request(makeApp().app).get(path);
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
  });
});
