/**
 * Air service — cached forecasts with a labelled fallback, and cached place searches.
 *
 * Responsibility: refuse positions outside India, snap coordinates to a 0.1° cell (about 11 km,
 * finer than the CAMS grid of about 0.4°, so every family in the cell shares one series and one
 * upstream call, and Open-Meteo never sees a home), keep the cell's forecast for 60 minutes and
 * never past the place's local midnight, share one upstream call among concurrent requests, and
 * answer with core's typical winter day (source `typical-winter-day`) when Open-Meteo fails.
 * Searches are kept for 24 hours. Boundary: the browser, explain and ask all read the same cell
 * here, so a server-side plan equals the one shown.
 */
import {
  type AirSeries,
  type AirSource,
  type PlaceResults,
  type Result,
  appError,
  err,
  isInsideIndia,
  ok,
  resolvePlaceAlias,
  typicalWinterDay,
} from '@hawa-ghadi/core';
import type { UpstreamUrls } from '../config.js';
import type { Logger } from '../logger.js';
import { createLruCache } from '../services/lru-cache.js';
import { INDIA_TIME_ZONE, MINUTE_MS, isTimeZone, localDate } from '../time.js';
import { fetchCamsSeries } from './open-meteo-air.js';
import { MIN_QUERY_CHARS, searchPlaces } from './open-meteo-places.js';

/** 10 cells per degree = 0.1°; CAMS global runs at about 0.4°, so nothing finer is lost. */
const CELLS_PER_DEGREE = 10;
/** CAMS updates twice a day; an hour keeps a session on one series and cuts upstream calls. */
const AIR_TTL_MS = 60 * MINUTE_MS;
/** A fallback is retried after 5 minutes, so an outage never pins the typical day for long. */
const FALLBACK_TTL_MS = 5 * MINUTE_MS;
/** Place names barely change; a day keeps repeat searches off the upstream. */
const PLACES_TTL_MS = 24 * 60 * MINUTE_MS;
/** About 200 cells cover every Indian metro area at 0.1°; one series is a few kilobytes. */
const MAX_CACHED_CELLS = 200;
/** Distinct place searches kept for a day; each answer is a handful of names. */
const MAX_CACHED_SEARCHES = 500;

export const PLACES_UNAVAILABLE_MESSAGE =
  'Place search is unavailable right now. Please try again or use your location.';

/** The cache key of a 0.1° cell, e.g. '28.6,77.2'. */
function cellKey(cell: Cell): string {
  return `${cell.lat.toFixed(1)},${cell.lon.toFixed(1)}`;
}

/** Fixed, input-free copy shown to the person (never echoes the coordinates). */
export const OUTSIDE_INDIA_MESSAGE =
  'Hawa Ghadi covers places in India only, because its air index, smog rules and emission figures are Indian.';

/** A 0.1° forecast cell, named by its centre. */
export interface Cell {
  readonly lat: number;
  readonly lon: number;
}

export interface AirService {
  /** The forecast for the cell around (lat, lon): cached, live or the typical-day fallback; refused outside India. */
  air(lat: number, lon: number): Promise<Result<AirSeries>>;
  places(query: string): Promise<Result<PlaceResults>>;
  /** Source of the series served last, for /api/health. */
  readonly lastSource: AirSource;
}

/**
 * The cell centre a coordinate pair snaps to.
 * @example
 * snapToCell(28.6139, 77.209); // { lat: 28.6, lon: 77.2 }
 */
export function snapToCell(lat: number, lon: number): Cell {
  const snap = (value: number): number => Math.round(value * CELLS_PER_DEGREE) / CELLS_PER_DEGREE;
  return { lat: snap(lat), lon: snap(lon) };
}

/**
 * The air service with its caches. The fallback is dated by India's clock on the server, never by
 * a caller, so no request can seed the shared cache with another day.
 * @example
 * const air = createAirService({ fetch, upstreams: config.upstreams, now: Date.now, logger });
 */
export function createAirService(deps: {
  readonly fetch: typeof fetch;
  readonly upstreams: UpstreamUrls;
  readonly now: () => number;
  readonly logger: Logger;
}): AirService {
  const { now, logger } = deps;
  /** Each series with the local day it was fetched on: a new day needs a new forecast. */
  const forecasts = createLruCache<{ series: AirSeries; day: string }>({
    maxEntries: MAX_CACHED_CELLS,
    ttlMs: AIR_TTL_MS,
    now,
  });
  const searches = createLruCache<PlaceResults>({
    maxEntries: MAX_CACHED_SEARCHES,
    ttlMs: PLACES_TTL_MS,
    now,
  });
  const pending = new Map<string, Promise<AirSeries>>();
  let lastSource: AirSource = 'cams-forecast';

  /** Today's date where the series is (India's when its zone is unknown). */
  const dayOf = (air: AirSeries): string =>
    localDate(now(), isTimeZone(air.timezone) ? air.timezone : INDIA_TIME_ZONE);

  const load = async (cell: Cell): Promise<AirSeries> => {
    const key = cellKey(cell);
    const url = deps.upstreams.airQuality;
    const live = await fetchCamsSeries({ fetch: deps.fetch, url, now }, cell);
    if (live.ok) {
      forecasts.set(key, { series: live.value, day: dayOf(live.value) });
      return live.value;
    }
    const hint = live.error.internalHint ?? 'none';
    logger.log('WARNING', 'air forecast fell back to the typical winter day', { hint });
    const fallback = typicalWinterDay(cell.lat, cell.lon, localDate(now(), INDIA_TIME_ZONE));
    forecasts.set(key, { series: fallback, day: dayOf(fallback) }, FALLBACK_TTL_MS);
    return fallback;
  };
  // Concurrent requests for one cell share one upstream call.
  const loadOnce = (cell: Cell): Promise<AirSeries> => {
    const key = cellKey(cell);
    const loading = pending.get(key) ?? load(cell).finally(() => pending.delete(key));
    pending.set(key, loading);
    return loading;
  };

  return {
    async air(lat, lon) {
      // Refuse before any cache or upstream work, so the proxy serves India only.
      if (!isInsideIndia(lat, lon))
        return err(appError('VALIDATION_FAILED', OUTSIDE_INDIA_MESSAGE));
      const cell = snapToCell(lat, lon);
      const cached = forecasts.get(cellKey(cell));
      // One series per cell per hour, and a new one after local midnight.
      const fresh = cached !== undefined && cached.day === dayOf(cached.series);
      const result = fresh ? cached.series : await loadOnce(cell);
      lastSource = result.source;
      return ok(result);
    },
    async places(query) {
      // The geocoder matches name prefixes only, so "Gurgaon" is searched as "Gurugram"; the
      // old and the new name then share one cache entry.
      const searched = resolvePlaceAlias(query.trim());
      const key = searched.toLowerCase();
      // Open-Meteo answers nothing for a one-character search, so it costs no call.
      if (key.length < MIN_QUERY_CHARS) return ok({ results: [] });
      const hit = searches.get(key);
      if (hit !== undefined) return ok(hit);
      const found = await searchPlaces(
        { fetch: deps.fetch, url: deps.upstreams.geocoding },
        searched,
      );
      if (found.ok) {
        searches.set(key, found.value);
        return found;
      }
      logger.log('WARNING', 'place search failed', { hint: found.error.internalHint ?? 'none' });
      return err(
        appError('UPSTREAM_FAILURE', PLACES_UNAVAILABLE_MESSAGE, found.error.internalHint),
      );
    },
    get lastSource() {
      return lastSource;
    },
  };
}
