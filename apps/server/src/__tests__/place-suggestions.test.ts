/**
 * Tests for GET /api/places/suggest and /api/places/details (Google Places API (New) behind the
 * server's key): 503 without a key or past the daily cap (the web then uses the basic search), the
 * exact requests Google receives, the mapping to the map contracts, the brief cache, the India
 * check, and failures that never leak the key. Google's replies follow its documented shapes.
 */
import { placeDetailsSchema, placeSuggestionsSchema } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { OUTSIDE_INDIA_MESSAGE, PLACES_UNAVAILABLE_MESSAGE } from '../air/air-service.js';
import { SUGGESTIONS_OFF_MESSAGE } from '../maps/place-suggestions.js';
import { MINUTE_MS } from '../time.js';
import { GOOGLE_TEST_KEY, googleMaps } from './google-fakes.js';
import { type Upstream, json, makeApp } from './helpers.js';

/** A UUID: the longest token Google accepts. */
const SESSION = '0b8e5f6a-3c2d-4e1f-9a7b-6c5d4e3f2a1b';

const suggestPath = (q: string, session = SESSION): string =>
  `/api/places/suggest?${new URLSearchParams({ q, session })}`;
const detailsPath = (id: string, session = SESSION): string =>
  `/api/places/details?${new URLSearchParams({ id, session })}`;

const prediction = (placeId: string, main: string, secondary?: string) => ({
  placePrediction: {
    placeId,
    structuredFormat: {
      mainText: { text: main, matches: [{ endOffset: 3 }] },
      ...(secondary === undefined ? {} : { secondaryText: { text: secondary } }),
    },
  },
});
const SUGGEST_REPLY = {
  suggestions: [
    prediction('ChIJ-dwarka-delhi', 'Dwarka', 'New Delhi, Delhi, India'),
    prediction('ChIJ-dwarka-gujarat', 'Dwarka', 'Gujarat, India'),
    { queryPrediction: { text: { text: 'dwarka sector 10' } } },
    prediction('not a place id!', 'Broken'),
  ],
};

const part = (longText: string, ...types: string[]) => ({ longText, shortText: longText, types });
const INDIA = { longText: 'India', shortText: 'IN', types: ['country', 'political'] };
const DETAILS_REPLY = {
  addressComponents: [
    part('Dwarka', 'sublocality_level_1', 'sublocality', 'political'),
    part('New Delhi', 'locality', 'political'),
    part('Delhi', 'administrative_area_level_1', 'political'),
    INDIA,
  ],
  location: { latitude: 28.5921, longitude: 77.046 },
  shortFormattedAddress: 'Dwarka, New Delhi, Delhi',
};

/** Google's two endpoints answering `replies`, recording every request they receive. */
function google(replies: { suggest?: unknown; details?: unknown } = {}) {
  const calls: { url: URL; init: RequestInit | undefined }[] = [];
  const upstream: Upstream = (url, init) => {
    calls.push({ url, init });
    const suggest = url.pathname.endsWith(':autocomplete');
    return json(suggest ? (replies.suggest ?? SUGGEST_REPLY) : (replies.details ?? DETAILS_REPLY));
  };
  return { calls, upstream };
}

/** The app with the test key, Google answering through `upstream`. */
function withKey(upstream: Upstream, caps: { placesDailyLimit?: number } = {}) {
  return makeApp({ config: { googleMaps: googleMaps(caps) }, upstream });
}

/** A place lookup that Google answers with `details`. */
const lookUp = (details: unknown) =>
  request(withKey(google({ details }).upstream).app).get(detailsPath('ChIJ-x'));

describe('GET /api/places/suggest and /details without Google', () => {
  it('answers 503 without a key, so the web uses the basic search, and reports basic places', async () => {
    const { app, urls } = makeApp();
    for (const path of [suggestPath('Dwarka'), detailsPath('ChIJ-dwarka-delhi')]) {
      const res = await request(app).get(path);
      expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
        503,
        'UNAVAILABLE',
        SUGGESTIONS_OFF_MESSAGE,
      ]);
    }
    expect(urls).toHaveLength(0);
    expect((await request(app).get('/api/health')).body.maps.places).toBe('basic');
  });

  it('is rate-limited like the other API routes', async () => {
    const { app } = makeApp();
    for (let i = 0; i < 120; i += 1) await request(app).get(suggestPath('Dwarka'));
    expect((await request(app).get(suggestPath('Dwarka'))).status).toBe(429);
  });
});

describe('GET /api/places/suggest with Google', () => {
  it('asks Autocomplete for Indian places with the key and a field mask, and maps the suggestions', async () => {
    const { calls, upstream } = google();
    const { app } = withKey(upstream);
    const res = await request(app).get(suggestPath('Dwarka'));
    // The query prediction and the malformed place are dropped, never guessed.
    expect(placeSuggestionsSchema.parse(res.body).suggestions).toEqual([
      { id: 'ChIJ-dwarka-delhi', name: 'Dwarka', detail: 'New Delhi, Delhi, India' },
      { id: 'ChIJ-dwarka-gujarat', name: 'Dwarka', detail: 'Gujarat, India' },
    ]);
    const [call] = calls;
    const headers = new Headers(call?.init?.headers);
    expect([call?.url.href, call?.init?.method]).toEqual([
      'https://places.googleapis.com/v1/places:autocomplete',
      'POST',
    ]);
    expect(headers.get('x-goog-api-key')).toBe(GOOGLE_TEST_KEY);
    expect(headers.get('x-goog-fieldmask')).toBe(
      'suggestions.placePrediction.placeId,suggestions.placePrediction.structuredFormat',
    );
    const body: unknown = JSON.parse(String(call?.init?.body));
    expect(body).toEqual({
      input: 'Dwarka',
      sessionToken: SESSION,
      includedRegionCodes: ['in'],
      languageCode: 'en',
    });
    expect((await request(app).get('/api/health')).body.maps.places).toBe('google');
  });

  it('keeps five suggestions at most, with an empty second line when Google gives none', async () => {
    const many = Array.from({ length: 7 }, (_, i) => prediction(`ChIJ-place-${i}`, `Place ${i}`));
    const { app } = withKey(google({ suggest: { suggestions: many } }).upstream);
    const { suggestions } = placeSuggestionsSchema.parse(
      (await request(app).get(suggestPath('Place'))).body,
    );
    expect([suggestions.length, suggestions[0]?.detail]).toEqual([5, '']);
  });

  it('caches a query for ten minutes whatever its case or spacing, and never sends one character', async () => {
    const { app, clock, urls } = withKey(google().upstream);
    await request(app).get(suggestPath('Dwarka  Sector 10'));
    await request(app).get(suggestPath('dwarka sector 10'));
    expect(urls).toHaveLength(1);
    clock.advance(11 * MINUTE_MS);
    await request(app).get(suggestPath('Dwarka Sector 10'));
    expect(urls).toHaveLength(2);
    expect((await request(app).get(suggestPath('D'))).body).toEqual({ suggestions: [] });
    expect(urls).toHaveLength(2);
  });
});

describe('GET /api/places/details with Google', () => {
  it('looks the place up with the session token and Essentials fields, named from its address', async () => {
    const { calls, upstream } = google();
    const res = await request(withKey(upstream).app).get(detailsPath('ChIJ-dwarka-delhi'));
    expect(placeDetailsSchema.parse(res.body)).toEqual({
      place: { name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.5921, lon: 77.046 },
    });
    const [call] = calls;
    expect(call?.url.pathname).toBe('/v1/places/ChIJ-dwarka-delhi');
    expect(Object.fromEntries(call?.url.searchParams ?? [])).toEqual({
      sessionToken: SESSION,
      languageCode: 'en',
    });
    expect(call?.init?.method).toBeUndefined();
    expect(new Headers(call?.init?.headers).get('x-goog-fieldmask')).toBe(
      'location,shortFormattedAddress,addressComponents',
    );
  });

  it.each([
    ['its locality without a sublocality', [part('New Delhi', 'locality')], 'New Delhi'],
    ['the first part of its short address otherwise', [], 'Sector 62'],
  ])('names a place from %s', async (_label, parts, name) => {
    const res = await lookUp({
      ...DETAILS_REPLY,
      addressComponents: [...parts, INDIA],
      shortFormattedAddress: 'Sector 62, Noida, Uttar Pradesh',
    });
    expect(placeDetailsSchema.parse(res.body).place).toMatchObject({ name, countryCode: 'IN' });
  });

  it('refuses a looked-up place outside India, like /api/air', async () => {
    const uk = { longText: 'United Kingdom', shortText: 'GB', types: ['country'] };
    const res = await lookUp({
      ...DETAILS_REPLY,
      addressComponents: [part('London', 'locality'), uk],
      location: { latitude: 51.5, longitude: -0.12 },
    });
    expect([res.status, res.body.error.message]).toEqual([400, OUTSIDE_INDIA_MESSAGE]);
  });
});

describe('place suggestion limits and failures', () => {
  it('stops asking Google once the daily cap is spent, still serves cached answers, and starts again the next day', async () => {
    const { app, clock, urls } = withKey(google().upstream, { placesDailyLimit: 2 });
    expect((await request(app).get(suggestPath('Dwarka'))).status).toBe(200);
    expect((await request(app).get(detailsPath('ChIJ-dwarka-delhi'))).status).toBe(200);
    const spent = await request(app).get(suggestPath('Lucknow'));
    expect([spent.status, spent.body.error.code]).toEqual([503, 'UNAVAILABLE']);
    expect((await request(app).get(suggestPath('dwarka'))).status).toBe(200);
    clock.advance(24 * 60 * MINUTE_MS);
    expect((await request(app).get(suggestPath('Lucknow'))).status).toBe(200);
    expect(urls).toHaveLength(3);
  });

  it.each([
    ['a refused key', () => json({ error: { code: 403 } }, 403), 'upstream status 403'],
    ['a network error', () => Promise.reject(new Error('ECONNRESET')), 'unreachable'],
  ])(
    'answers 502 with plain copy on %s, logging why but never the key',
    async (_l, answer, hint) => {
      const { app, logs } = withKey(answer);
      for (const path of [suggestPath('Pune'), detailsPath('ChIJ-pune')]) {
        const res = await request(app).get(path);
        expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
          502,
          'UPSTREAM_FAILURE',
          PLACES_UNAVAILABLE_MESSAGE,
        ]);
        expect(res.text).not.toContain(GOOGLE_TEST_KEY);
      }
      expect(logs.filter((line) => line.includes(hint))).toHaveLength(2);
      expect(logs.join('\n')).not.toContain(GOOGLE_TEST_KEY);
    },
  );

  it.each([
    ['without a location', { addressComponents: [INDIA], shortFormattedAddress: 'Pune' }],
    [
      'that cannot be named',
      { ...DETAILS_REPLY, addressComponents: [INDIA], shortFormattedAddress: '' },
    ],
  ])('refuses a looked-up place %s with 502', async (_label, details) => {
    const res = await lookUp(details);
    expect([res.status, res.body.error.code]).toEqual([502, 'UPSTREAM_FAILURE']);
  });

  it.each([
    '/api/places/suggest?q=Dwarka',
    suggestPath('Dwarka', 'short'),
    suggestPath('Dwarka', 'x'.repeat(37)),
    suggestPath('x'.repeat(81)),
    detailsPath('a/b'),
    detailsPath('ChIJ-x', 'bad token!'),
    `${detailsPath('ChIJ-x')}&extra=1`,
  ])('rejects %s with 400 before calling Google', async (path) => {
    const { app, urls } = withKey(google().upstream);
    const res = await request(app).get(path);
    expect([res.status, res.body.error.code, urls.length]).toEqual([400, 'VALIDATION_FAILED', 0]);
  });
});
