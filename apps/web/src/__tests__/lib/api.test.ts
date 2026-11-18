/**
 * Responsibility: the API client calls each route with the right method, path and body, accepts
 * only on-contract replies (core's schemas), and turns every failure into a typed ApiError.
 * Boundary: fetch is stubbed; the server's own behaviour is tested in apps/server.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  API_PATHS,
  NETWORK_ERROR_MESSAGE,
  NETWORK_STATUS,
  UNREADABLE_RESPONSE_MESSAGE,
  askPlan,
  explainPlan,
  fetchAir,
  fetchGoogleServices,
  readProfile,
  searchPlaces,
} from '../../lib/api';
import { GEMINI_PROVENANCE, jsonResponse, sampleHousehold, stubFetch } from '../helpers';

const TODAY = '2026-11-19';
const household = sampleHousehold();
const place = {
  name: 'Lucknow',
  region: 'Uttar Pradesh',
  countryCode: 'IN',
  lat: 26.85,
  lon: 80.95,
};
const draft = { people: [], routines: [], quotes: [], missing: [] };
const hours = Array.from({ length: 24 }, (_, h) => ({
  t: `${TODAY}T${String(h).padStart(2, '0')}:00`,
  pm25: 80,
  pm10: 140,
  no2: 30,
  o3: 20,
  co: 900,
  so2: 8,
}));
const air = {
  source: 'cams-forecast',
  timezone: 'Asia/Kolkata',
  lat: 26.85,
  lon: 80.95,
  hours,
  attribution: 'Open-Meteo, CAMS (CC BY 4.0)',
};

const CASES = [
  {
    name: 'searchPlaces',
    call: () => searchPlaces('Lucknow'),
    url: `${API_PATHS.places}?q=Lucknow`,
    method: 'GET',
    reply: { results: [place] },
  },
  {
    name: 'fetchAir',
    call: () => fetchAir(26.85, 80.95),
    url: `${API_PATHS.air}?lat=26.85&lon=80.95`,
    method: 'GET',
    reply: air,
  },
  {
    name: 'readProfile',
    call: () => readProfile({ text: 'Dadi', language: 'en' }),
    url: API_PATHS.readProfile,
    method: 'POST',
    reply: { draft, provenance: GEMINI_PROVENANCE },
  },
  {
    name: 'explainPlan',
    call: () => explainPlan({ household, day: 'today', today: TODAY }),
    url: API_PATHS.explain,
    method: 'POST',
    reply: { paragraphs: ['Walk after lunch.'], provenance: GEMINI_PROVENANCE },
  },
  {
    name: 'askPlan',
    call: () => askPlan({ household, today: TODAY, question: 'Walk at 6 pm?', history: [] }),
    url: API_PATHS.ask,
    method: 'POST',
    reply: { kind: 'answer', answer: 'Yes, at 3 pm instead.', provenance: GEMINI_PROVENANCE },
  },
  {
    name: 'fetchGoogleServices',
    call: () => fetchGoogleServices(),
    url: API_PATHS.googleServices,
    method: 'GET',
    reply: { services: [] },
  },
] as const;

describe('api client', () => {
  it.each(CASES)(
    '$name calls $method $url and returns the validated body',
    async ({ call, url, method, reply }) => {
      const fetchMock = stubFetch(jsonResponse(reply));
      const result = await call();
      expect(result).toEqual({ ok: true, value: reply });
      const [path, init] = fetchMock.mock.calls[0] ?? [];
      expect(path).toBe(url);
      expect(init?.method ?? 'GET').toBe(method);
    },
  );

  it.each(CASES)('$name rejects an off-contract body as unreadable', async ({ call }) => {
    stubFetch(jsonResponse({ unexpected: true }));
    expect(await call()).toEqual({
      ok: false,
      error: { code: 'INTERNAL', message: UNREADABLE_RESPONSE_MESSAGE, status: 200 },
    });
  });

  it('passes the server error envelope through with its status', async () => {
    stubFetch(jsonResponse({ error: { code: 'RATE_LIMITED', message: 'Slow down.' } }, 429));
    expect(await searchPlaces('Delhi')).toEqual({
      ok: false,
      error: { code: 'RATE_LIMITED', message: 'Slow down.', status: 429 },
    });
  });

  it('reads a non-JSON error page as unreadable', async () => {
    stubFetch(new Response('<html>bad gateway</html>', { status: 502 }));
    expect(await fetchGoogleServices()).toEqual({
      ok: false,
      error: { code: 'INTERNAL', message: UNREADABLE_RESPONSE_MESSAGE, status: 502 },
    });
  });

  it('reports a request that never reached the server', async () => {
    vi.stubGlobal('fetch', vi.fn<typeof fetch>().mockRejectedValue(new TypeError('offline')));
    expect(await fetchAir(28.61, 77.21)).toEqual({
      ok: false,
      error: { code: 'INTERNAL', message: NETWORK_ERROR_MESSAGE, status: NETWORK_STATUS },
    });
  });

  it('sends JSON bodies for POST routes', async () => {
    const fetchMock = stubFetch(jsonResponse({ draft, provenance: GEMINI_PROVENANCE }));
    await readProfile({ text: 'Beta 8 saal ka', language: 'hi' });
    const init = fetchMock.mock.calls[0]?.[1];
    expect(init?.body).toBe(JSON.stringify({ text: 'Beta 8 saal ka', language: 'hi' }));
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json');
  });
});
