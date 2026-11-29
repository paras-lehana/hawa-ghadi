/**
 * Tests for GET /api/places (the Open-Meteo geocoding client and its day-long cache): Indian places
 * only, every hit inside India's bounds in the upstream's order, places that read the same listed
 * once, and a plain 502 message when the search fails. Expected values are read from the recorded
 * fixture.
 */
import { placeResultsSchema } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { PLACES_UNAVAILABLE_MESSAGE } from '../air/air-service.js';
import { MINUTE_MS } from '../time.js';
import { PLACES_FIXTURE, json, makeApp } from './helpers.js';

const DAY_MINUTES = 24 * 60;

const placesSchema = z.object({ results: z.array(z.object({ country_code: z.string() }).loose()) });
const recordedHits = placesSchema.parse(PLACES_FIXTURE).results;

describe('GET /api/places', () => {
  it('asks for Indian places only, keeps the hits inside India, and caches the search for a day', async () => {
    const { app, clock, urls } = makeApp();
    const res = await request(app).get('/api/places?q=Lucknow');
    const places = placeResultsSchema.parse(res.body);
    const indian = recordedHits.filter((hit) => hit.country_code === 'IN');
    // The recording also holds Lucknows in Australia, Canada and the USA: none may come back.
    expect(indian.length).toBeLessThan(recordedHits.length);
    expect(places.results).toHaveLength(indian.length);
    expect(places.results[0]).toMatchObject({
      name: 'Lucknow',
      region: 'Uttar Pradesh',
      countryCode: 'IN',
    });
    expect(places.results.every((place) => place.countryCode === 'IN')).toBe(true);
    expect(Object.fromEntries(urls[0]?.searchParams ?? [])).toMatchObject({
      name: 'Lucknow',
      count: '10',
      countryCode: 'IN',
      language: 'en',
    });
    await request(app).get('/api/places?q=lucknow');
    expect(urls).toHaveLength(1);
    clock.advance((DAY_MINUTES + 60) * MINUTE_MS);
    await request(app).get('/api/places?q=Lucknow');
    expect(urls).toHaveLength(2);
  });

  it.each([
    ['Gurgaon', 'Gurugram'],
    ['bombay', 'Mumbai'],
    ['Bangalore south', 'Bengaluru south'],
  ])('searches the old name %s as %s, and the two share one cache entry', async (old, current) => {
    const { app, urls } = makeApp();
    await request(app).get(`/api/places?q=${encodeURIComponent(old)}`);
    expect(urls.map((url) => url.searchParams.get('name'))).toEqual([current]);
    await request(app).get(`/api/places?q=${encodeURIComponent(current.toLowerCase())}`);
    expect(urls).toHaveLength(1);
  });

  it('answers a one-character search without calling the upstream', async () => {
    const { app, urls } = makeApp();
    expect((await request(app).get('/api/places?q=%20L%20')).body).toEqual({ results: [] });
    expect(urls).toHaveLength(0);
  });

  it('returns no results for an unknown place and drops hits that do not fit the contract', async () => {
    const odd = {
      results: [{ name: 'No country', latitude: 1, longitude: 2 }, { name: '' }, 'junk'],
    };
    const empty = makeApp({ upstream: () => json({ generationtime_ms: 0.2 }) });
    expect((await request(empty.app).get('/api/places?q=Zzqxv')).body).toEqual({ results: [] });
    const dropped = makeApp({ upstream: () => json(odd) });
    expect((await request(dropped.app).get('/api/places?q=Odd')).body).toEqual({ results: [] });
  });

  it('lists places that read the same once, keeping the first (the best ranked)', async () => {
    const hit = { name: 'Dwārkāpur', admin1: 'Uttar Pradesh', country_code: 'IN' };
    const results = [
      { ...hit, latitude: 26.1, longitude: 80.1 },
      { ...hit, latitude: 26.2, longitude: 80.2 },
      { ...hit, admin1: 'Bihar', latitude: 25.6, longitude: 85.1 },
    ];
    const { app } = makeApp({ upstream: () => json({ results }) });
    const places = placeResultsSchema.parse((await request(app).get('/api/places?q=Dwarka')).body);
    expect(places.results.map((place) => [place.region, place.lat])).toEqual([
      ['Uttar Pradesh', 26.1],
      ['Bihar', 25.6],
    ]);
  });

  it('answers 502 with a plain message when the search fails, and redacts PII before the upstream sees it', async () => {
    const failing = makeApp({ upstream: () => json({}, 500) });
    const res = await request(failing.app).get('/api/places?q=Pune');
    expect([res.status, res.body.error.code]).toEqual([502, 'UPSTREAM_FAILURE']);
    expect(res.body.error.message).toBe(PLACES_UNAVAILABLE_MESSAGE);
    const { urls } = failing;
    await request(failing.app).get('/api/places?q=Pune%209876543210');
    expect(urls.at(-1)?.searchParams.get('name')).not.toContain('9876543210');
    expect((await request(failing.app).get(`/api/places?q=${'x'.repeat(200)}`)).status).toBe(400);
  });
});
