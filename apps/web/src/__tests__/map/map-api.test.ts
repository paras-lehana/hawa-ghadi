/**
 * The map routes of the API client: each route's path and query, only on-contract replies
 * accepted, and the health report read for its map capabilities alone.
 */
import { describe, expect, it } from 'vitest';
import {
  API_PATHS,
  UNREADABLE_RESPONSE_MESSAGE,
  fetchAirGrid,
  fetchMapCapabilities,
  fetchPlaceDetails,
  fetchPlaceSuggestions,
} from '../../lib/api';
import { jsonResponse, stubFetch } from '../helpers';
import { GRID } from './map-fixture';

const SESSION = '3f2b8c1e-7d4a-4f5e-9b6a-1c2d3e4f5a6b';
const PLACE = { name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.59, lon: 77.05 };
const SUGGESTION = { id: 'ChIJ-dwarka_1', name: 'Dwarka', detail: 'New Delhi, Delhi, India' };

const CASES = [
  {
    name: 'fetchPlaceSuggestions',
    call: () => fetchPlaceSuggestions('Dwar ka', SESSION),
    url: `${API_PATHS.placeSuggest}?q=Dwar+ka&session=${SESSION}`,
    reply: { suggestions: [SUGGESTION] },
  },
  {
    name: 'fetchPlaceDetails',
    call: () => fetchPlaceDetails(SUGGESTION.id, SESSION),
    url: `${API_PATHS.placeDetails}?id=${SUGGESTION.id}&session=${SESSION}`,
    reply: { place: PLACE },
  },
  {
    name: 'fetchAirGrid',
    call: () => fetchAirGrid(28.59, 77.05),
    url: `${API_PATHS.airGrid}?lat=28.59&lon=77.05`,
    reply: GRID,
  },
] as const;

describe('map routes', () => {
  it.each(CASES)('$name calls GET $url and returns the validated body', async (route) => {
    const fetchMock = stubFetch(jsonResponse(route.reply));
    expect(await route.call()).toEqual({ ok: true, value: route.reply });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(route.url);
  });

  it.each(CASES)('$name rejects an off-contract body as unreadable', async ({ call }) => {
    stubFetch(jsonResponse({ unexpected: true }));
    expect(await call()).toEqual({
      ok: false,
      error: { code: 'INTERNAL', message: UNREADABLE_RESPONSE_MESSAGE, status: 200 },
    });
  });
});

describe('fetchMapCapabilities', () => {
  it('reads only the map capabilities from the health report', async () => {
    const fetchMock = stubFetch(
      jsonResponse({ status: 'ok', version: '0.4.0', maps: { places: 'google', heatmap: true } }),
    );
    expect(await fetchMapCapabilities()).toEqual({
      ok: true,
      value: { places: 'google', heatmap: true },
    });
    expect(fetchMock.mock.calls[0]?.[0]).toBe(API_PATHS.health);
  });

  it('treats a health report without map capabilities as unreadable', async () => {
    stubFetch(jsonResponse({ status: 'ok', version: '0.3.0' }));
    expect((await fetchMapCapabilities()).ok).toBe(false);
  });
});
