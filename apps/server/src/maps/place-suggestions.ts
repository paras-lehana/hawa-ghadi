/**
 * Place suggestions: Google's autocomplete and place lookup behind a key, a daily cap and a cache.
 *
 * Responsibility: answer 503 when there is no key or the day's cap is spent, so the web falls back
 * to the basic search; keep each normalised query's suggestions for a few minutes; count every
 * request sent to Google against the cap; and refuse a looked-up place outside India like /api/air.
 * Boundary: policy only; the wire format is google-places.ts's.
 */
import {
  type PlaceDetails,
  type PlaceSuggestions,
  type Result,
  appError,
  err,
  isInsideIndia,
  ok,
} from '@hawa-ghadi/core';
import { OUTSIDE_INDIA_MESSAGE, PLACES_UNAVAILABLE_MESSAGE } from '../air/air-service.js';
import { MIN_QUERY_CHARS } from '../air/open-meteo-places.js';
import type { GoogleMapsConfig } from '../config.js';
import type { Logger } from '../logger.js';
import { createDailyBudget } from '../services/daily-budget.js';
import { createLruCache } from '../services/lru-cache.js';
import { createSingleFlight } from '../services/single-flight.js';
import { MINUTE_MS } from '../time.js';
import { type GooglePlacesDeps, placeDetails, suggestPlaces } from './google-places.js';

/** Long enough for repeat keystrokes and neighbours typing the same name; Google's content is not kept long. */
const SUGGESTION_TTL_MS = 10 * MINUTE_MS;
/** Distinct queries kept at once; each answer is five short lines. */
const MAX_CACHED_QUERIES = 500;
/** The name this service spends its daily cap under. */
const PLACES_BUDGET = 'google-places';

/** Fixed copy for a missing key or a spent cap: the basic search takes over. */
export const SUGGESTIONS_OFF_MESSAGE =
  'Place suggestions are off right now, so the basic place search answers instead.';

export interface PlaceSuggestionService {
  /** 'google' with a key; 'basic' tells the web to search with GET /api/places. */
  readonly mode: 'google' | 'basic';
  suggest(query: string, session: string): Promise<Result<PlaceSuggestions>>;
  details(id: string, session: string): Promise<Result<PlaceDetails>>;
}

/** What the service is built from. */
export interface PlaceSuggestionDeps {
  readonly fetch: typeof fetch;
  readonly google: GoogleMapsConfig;
  readonly now: () => number;
  readonly logger: Logger;
}

const off = (): Result<never> => err(appError('UNAVAILABLE', SUGGESTIONS_OFF_MESSAGE));

/** Without a key, every call says the suggestions are off. */
const BASIC_PLACES: PlaceSuggestionService = {
  mode: 'basic',
  suggest: () => Promise.resolve(off()),
  details: () => Promise.resolve(off()),
};

/** A query's cache key: case and runs of spaces do not change Google's answer. */
function normalise(query: string): string {
  return query.toLowerCase().replace(/\s+/g, ' ');
}

/** Suggestions and lookups from Google, cached and capped. */
function googlePlaces(deps: PlaceSuggestionDeps, client: GooglePlacesDeps): PlaceSuggestionService {
  const { now, logger } = deps;
  const limits = new Map([[PLACES_BUDGET, deps.google.placesDailyLimit]]);
  const budget = createDailyBudget({ limits, now });
  const cache = createLruCache<PlaceSuggestions>({
    maxEntries: MAX_CACHED_QUERIES,
    ttlMs: SUGGESTION_TTL_MS,
    now,
  });

  /** One request to Google if today's cap allows it; a failure keeps its status with plain copy. */
  const askGoogle = async <T>(call: () => Promise<Result<T>>): Promise<Result<T>> => {
    if (!budget.available(PLACES_BUDGET)) return off();
    budget.spend(PLACES_BUDGET);
    const answer = await call();
    if (answer.ok) return answer;
    const hint = answer.error.internalHint ?? 'none';
    logger.log('WARNING', 'google places request failed', { hint });
    return err(appError(answer.error.code, PLACES_UNAVAILABLE_MESSAGE, hint));
  };
  // Concurrent requests for one query share one request to Google, and one unit of the cap.
  const once = createSingleFlight<Result<PlaceSuggestions>>();
  const load = async (key: string, query: string, session: string) => {
    const found = await askGoogle(() => suggestPlaces(client, query, session));
    if (!found.ok) return found;
    const answer = { suggestions: found.value };
    cache.set(key, answer);
    return ok(answer);
  };

  return {
    mode: 'google',
    suggest(query, session) {
      const key = normalise(query);
      // Like the basic search, one character is never sent: it would spend a request on noise.
      if (key.length < MIN_QUERY_CHARS) return Promise.resolve(ok({ suggestions: [] }));
      const hit = cache.get(key);
      return hit === undefined
        ? once(key, () => load(key, query, session))
        : Promise.resolve(ok(hit));
    },
    async details(id, session) {
      const found = await askGoogle(() => placeDetails(client, id, session));
      if (!found.ok) return found;
      if (!isInsideIndia(found.value.lat, found.value.lon)) {
        return err(appError('VALIDATION_FAILED', OUTSIDE_INDIA_MESSAGE));
      }
      return ok({ place: found.value });
    },
  };
}

/**
 * The place suggestion service: Google's when the server holds a key, else the basic stand-in.
 * @example
 * const places = createPlaceSuggestions({ fetch, google: config.googleMaps, now: Date.now, logger });
 */
export function createPlaceSuggestions(deps: PlaceSuggestionDeps): PlaceSuggestionService {
  const { apiKey } = deps.google;
  return apiKey === undefined ? BASIC_PLACES : googlePlaces(deps, { fetch: deps.fetch, apiKey });
}
