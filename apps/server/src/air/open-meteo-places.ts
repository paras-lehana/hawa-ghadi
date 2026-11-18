/**
 * Open-Meteo Geocoding client — place search for the location picker.
 *
 * Responsibility: look a typed name up in Open-Meteo's GeoNames search restricted to India, validate
 * each hit, keep only hits inside India's bounds, and map it to the core place contract (name,
 * state, country, coordinates) in the upstream's population order, so the web can offer a chooser
 * instead of auto-picking the first hit. Boundary: no caching or old-name aliasing (air-service.ts);
 * a malformed or out-of-bounds hit is dropped, never guessed.
 */
import {
  MAX_LABEL_CHARS,
  type PlaceResult,
  type PlaceResults,
  type Result,
  appError,
  clipText,
  err,
  isInsideIndia,
  ok,
  placeResultSchema,
} from '@hawa-ghadi/core';
import { z } from 'zod';
import { fetchUpstreamJson } from './upstream.js';

/** The contract allows ten hits; a chooser needs them, since "Dwarka" alone names six Indian places. */
const PLACE_RESULTS = '10';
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
 * Searches Indian places by name; an empty list when nothing matched.
 * @example
 * await searchPlaces({ fetch, url }, 'Lucknow'); // ok({ results: [{ name: 'Lucknow', … }] })
 */
export async function searchPlaces(
  deps: { readonly fetch: typeof fetch; readonly url: string },
  query: string,
): Promise<Result<PlaceResults>> {
  const url = new URL(deps.url);
  const params = {
    name: query,
    count: PLACE_RESULTS,
    countryCode: COUNTRY_FILTER,
    language: 'en',
    format: 'json',
  };
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, value));
  const body = await fetchUpstreamJson(deps.fetch, url);
  if (!body.ok) return body;
  const reply = replySchema.safeParse(body.value);
  if (!reply.success) return err(appError('UPSTREAM_FAILURE', undefined, 'places reply invalid'));
  return ok({ results: reply.data.results.flatMap(toPlace) });
}
