/**
 * Tests for GET /api/air: the Open-Meteo air client, the cell cache, the local-day trim, the
 * India-only refusal and the labelled typical-day fallback.
 *
 * Responsibility: prove the series the browser plans from is the recorded forecast from the place's
 * local yesterday to tomorrow, shared per 0.1° cell for an hour, that places outside India are
 * refused, and that any upstream failure serves core's typical day. Boundary: supertest against
 * buildApp with a fake fetch over recorded fixtures and a fake clock; expected values are read from
 * the fixtures or computed by core.
 */
import { addDaysIso, airSeriesSchema, typicalWinterDay } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { OUTSIDE_INDIA_MESSAGE, snapToCell } from '../air/air-service.js';
import {
  AIR_FIXTURE,
  CLOCK_START_MS,
  TODAY,
  type Upstream,
  json,
  makeApp,
  recordedUpstream,
} from './helpers.js';

const MINUTE_MS = 60_000;
const DELHI = '/api/air?lat=28.6139&lon=77.209';

const fixtureSchema = z
  .object({
    hourly: z.object({ time: z.array(z.string()), pm2_5: z.array(z.number().nullable()) }).loose(),
  })
  .loose();
const recorded = fixtureSchema.parse(AIR_FIXTURE);

/** An upstream whose air host answers `body` (or fails) and whose geocoding host is recorded. */
function airAnswers(answer: () => Promise<Response>): Upstream {
  return (url) => (url.hostname.startsWith('air-quality') ? answer() : recordedUpstream(url));
}

describe('GET /api/air from the live forecast', () => {
  it('returns the place’s local yesterday to tomorrow, mapped from the recorded reply, for the snapped cell', async () => {
    const { app, urls } = makeApp();
    const res = await request(app).get(DELHI);
    const series = airSeriesSchema.parse(res.body);
    const yesterday = `${addDaysIso(TODAY, -1)}T00:00`;
    const first = recorded.hourly.time.indexOf(yesterday);
    expect(series).toMatchObject({
      source: 'cams-forecast',
      timezone: 'Asia/Kolkata',
      ...snapToCell(28.6139, 77.209),
    });
    expect(series.hours).toHaveLength(72);
    expect(series.hours[0]).toMatchObject({ t: yesterday, pm25: recorded.hourly.pm2_5[first] });
    expect(series.hours.at(-1)?.t).toBe(recorded.hourly.time[first + 71]);
    expect(series.attribution).toContain('Open-Meteo');
    const params = Object.fromEntries(urls[0]?.searchParams ?? []);
    expect(params).toMatchObject({
      latitude: '28.6',
      longitude: '77.2',
      past_days: '1',
      forecast_days: '3',
      timezone: 'auto',
    });
    expect(params['hourly']?.split(',')).toHaveLength(6);
    expect(params['hourly']).not.toContain('aqi');
  });

  it('serves one 0.1° cell from cache for an hour, to concurrent requests too, and fetches another cell anew', async () => {
    const { app, clock, urls } = makeApp();
    await Promise.all([request(app).get(DELHI), request(app).get('/api/air?lat=28.64&lon=77.16')]);
    expect(urls).toHaveLength(1);
    await request(app).get('/api/air?lat=19.07&lon=72.88');
    expect(urls).toHaveLength(2);
    clock.advance(59 * MINUTE_MS);
    await request(app).get(DELHI);
    expect(urls).toHaveLength(2);
    clock.advance(2 * MINUTE_MS);
    await request(app).get(DELHI);
    expect(urls).toHaveLength(3);
  });

  it('refetches a cached series once the place passes local midnight', async () => {
    const lateEvening = CLOCK_START_MS + 12 * 60 * MINUTE_MS + 20 * MINUTE_MS; // 23:50 IST
    const { app, clock, urls } = makeApp({ clockStart: lateEvening });
    expect((await request(app).get(DELHI)).body.hours[0].t).toBe(`${addDaysIso(TODAY, -1)}T00:00`);
    clock.advance(20 * MINUTE_MS);
    const next = airSeriesSchema.parse((await request(app).get(DELHI)).body);
    // The recording ends on the 20th, so the new day's series is the 19th and 20th only.
    expect([urls.length, next.hours[0]?.t, next.hours.length]).toEqual([2, `${TODAY}T00:00`, 48]);
  });

  it('turns an out-of-range value into a gap instead of rejecting the series', async () => {
    const bent = structuredClone(recorded);
    bent.hourly.pm2_5[bent.hourly.time.indexOf(`${TODAY}T00:00`)] = -5;
    const { app } = makeApp({ upstream: airAnswers(() => json(bent)) });
    const series = airSeriesSchema.parse((await request(app).get(DELHI)).body);
    const gap = series.hours.find((hour) => hour.t === `${TODAY}T00:00`);
    expect([series.source, gap?.pm25]).toEqual(['cams-forecast', null]);
  });
});

describe('GET /api/air outside India', () => {
  it.each([
    ['London', '/api/air?lat=51.5&lon=-0.12'],
    ['Colombo', '/api/air?lat=5.9&lon=79.85'],
    ['Bangkok', '/api/air?lat=13.7&lon=100.5'],
  ])('refuses %s with a 400 before any upstream call', async (_city, path) => {
    const { app, urls } = makeApp();
    const res = await request(app).get(path);
    expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
      400,
      'VALIDATION_FAILED',
      OUTSIDE_INDIA_MESSAGE,
    ]);
    expect(urls).toHaveLength(0);
  });

  it('serves the corners of the bounding box', async () => {
    const { app } = makeApp();
    expect((await request(app).get('/api/air?lat=6&lon=68')).status).toBe(200);
    expect((await request(app).get('/api/air?lat=37.5&lon=98')).status).toBe(200);
  });
});

describe('GET /api/air fallback', () => {
  const typical = typicalWinterDay(28.6, 77.2, TODAY);

  it.each([
    ['a 503', () => json({ reason: 'down' }, 503)],
    ['a network error', () => Promise.reject(new Error('ECONNRESET'))],
    ['a reply that fails validation', () => json({ hourly: { time: ['x'] } })],
    [
      'a reply that does not reach today',
      () =>
        json({
          timezone: 'Asia/Kolkata',
          hourly: {
            ...recorded.hourly,
            time: recorded.hourly.time.map((t) => t.replace('2026-11', '2025-11')),
          },
        }),
    ],
  ])('serves core typical winter day on %s and says so in /api/health', async (_label, answer) => {
    const { app, logs } = makeApp({ upstream: airAnswers(answer) });
    const res = await request(app).get(DELHI);
    expect(res.status).toBe(200);
    expect(res.body).toEqual(JSON.parse(JSON.stringify(typical)));
    expect((await request(app).get('/api/health')).body.air).toEqual({
      source: 'typical-winter-day',
    });
    expect(logs.some((line) => line.includes('typical winter day'))).toBe(true);
  });

  it('retries the upstream after 5 minutes and never calls a host off the allow-list', async () => {
    let down = true;
    const { app, clock, urls } = makeApp({
      upstream: airAnswers(() => (down ? json({}, 500) : json(AIR_FIXTURE))),
    });
    await request(app).get(DELHI);
    down = false;
    clock.advance(6 * MINUTE_MS);
    expect((await request(app).get(DELHI)).body.source).toBe('cams-forecast');
    expect(urls).toHaveLength(2);
    const off = makeApp({
      config: {
        upstreams: {
          airQuality: 'https://evil.example/air',
          geocoding: 'https://evil.example/geo',
        },
      },
    });
    expect((await request(off.app).get(DELHI)).body.source).toBe('typical-winter-day');
    expect((await request(off.app).get('/api/places?q=Pune')).status).toBe(502);
    expect(off.urls).toHaveLength(0);
  });

  it.each([
    '/api/air?lat=200&lon=77',
    '/api/air?lat=north&lon=77',
    '/api/air?lon=77',
    '/api/air?lat=1&lon=2&x=3',
  ])('rejects %s with 400', async (path) => {
    const res = await request(makeApp().app).get(path);
    expect([res.status, res.body.error.code]).toEqual([400, 'VALIDATION_FAILED']);
  });
});
