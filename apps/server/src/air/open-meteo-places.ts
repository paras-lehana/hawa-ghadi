/**
 * Open-Meteo Geocoding client: place search for the location picker.
 *
 * Responsibility: search Open-Meteo's GeoNames index for Indian places, keep only valid hits inside
 * India's bounds and map them to the core place contract in the upstream's population order, so
 * the web offers a chooser instead of auto-picking the first hit. Boundary: no caching or old-name
 * aliasing (air-service.ts); a malformed or out-of-bounds hit is dropped, never guessed.
 */
import {
  MAX_LABEL_CHARS,
  type PlaceResult,
  type PlaceResults,
  type Result,
  clipText,
  isInsideIndia,
  ok,
  placeResultSchema,
} from '@hawa-ghadi/core';
import { z } from 'zod';
import { fetchUpstreamReply } from './upstream.js';

/** The contract allows ten hits; a chooser needs them, since "Dwarka" alone names six Indian places. */
const PLACE_RESULTS = 10;
/** ISO 3166 code sent to the geocoder, so the ten slots are never spent on Lucknow, Australia. */
const COUNTRY_FILTER = 'IN';
/** Open-Meteo returns nothing for one character (probed 2026-11-19: "G" gave 0 hits), so it is never asked. */
export const MIN_QUERY_CHARS = 2;

const hitSchema = z.object({
  name: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  country_code: z.string().default(''),
  admin1: z.string().optional(),
});
const replySchema = z.object({ results: z.array(z.unknown()).default([]) });

/** One hit in the core shape, or nothing when it does not fit the contract or lies outside India. */
function toPlace(raw: unknown): PlaceResult[] {
  const hit = hitSchema.safeParse(raw);
  if (!hit.success || !isInsideIndia(hit.data.latitude, hit.data.longitude)) return [];
  const { name, latitude: lat, longitude: lon, country_code: code, admin1 } = hit.data;
  const region = admin1 === undefined ? {} : { region: clipText(admin1, MAX_LABEL_CHARS) };
  const label = clipText(name, MAX_LABEL_CHARS);
  const place = { name: label, ...region, countryCode: code.toUpperCase(), lat, lon };
  const parsed = placeResultSchema.safeParse(place);
  return parsed.success ? [parsed.data] : [];
}

/**
 * Places that read the same in the list (villages sharing a name and a state) are one choice to the
 * family, so only the first of each, the best match Open-Meteo ranks highest, is kept.
 */
function distinctByLabel(results: readonly PlaceResult[]): PlaceResult[] {
  const seen = new Set<string>();
  return results.filter((place) => {
    const label = [place.name, place.region ?? '', place.countryCode].join('|');
    if (seen.has(label)) return false;
    seen.add(label);
    return true;
  });
}

/**
 * Searches Indian places by name; an empty list when nothing matched.
 * @example
 * await searchPlaces({ fetch, url }, 'Lucknow'); // ok({ results: [{ name: 'Lucknow', … }] })
 */
export async function searchPlaces(
  deps: { readonly fetch: typeof fetch; readonly url: string },
  query: string,
): Promise<Result<PlaceResults>> {
  const reply = await fetchUpstreamReply({
    fetch: deps.fetch,
    endpoint: deps.url,
    params: {
      name: query,
      count: PLACE_RESULTS,
      countryCode: COUNTRY_FILTER,
      language: 'en',
      format: 'json',
    },
    schema: replySchema,
    label: 'places',
  });
  if (!reply.ok) return reply;
  return ok({ results: distinctByLabel(reply.value.results.flatMap(toPlace)) });
}
