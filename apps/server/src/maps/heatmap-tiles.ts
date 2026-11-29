/**
 * Heatmap tiles: Google's air-quality heatmap for the air map, fetched by the server.
 *
 * Responsibility: when the server switches tiles on and holds a key, fetch a tile from the Air
 * Quality API (the key travels as the query parameter Google requires and is never logged),
 * accept only a PNG, keep a few hundred tiles for an hour, share concurrent fetches of one tile
 * and count each fetch against the daily cap; otherwise say the tiles are off. Boundary: the HTTP
 * caching headers are the route's (http/respond.ts).
 */
import { type HeatmapTile, type Result, appError, err, ok } from '@hawa-ghadi/core';
import { GOOGLE_MAPS_URLS, fetchUpstreamPng } from '../air/upstream.js';
import type { GoogleMapsConfig } from '../config.js';
import type { Logger } from '../logger.js';
import { createDailyBudget } from '../services/daily-budget.js';
import { createLruCache } from '../services/lru-cache.js';
import { createSingleFlight } from '../services/single-flight.js';
import { SECOND_MS } from '../time.js';

/** Google redraws the heatmap hourly, so this server and browsers keep a tile for an hour. */
export const TILE_TTL_SECONDS = 3_600;
/** A few hundred tiles (a few megabytes) cover the cities a busy hour looks at. */
const MAX_CACHED_TILES = 300;
/** The name this service spends its daily cap under. */
const TILES_BUDGET = 'google-heatmap';

/** Fixed copy: tiles are switched off here (no key, or GOOGLE_HEATMAP is off). */
export const HEATMAP_OFF_MESSAGE = 'The air-quality heatmap is switched off on this server.';
/** Fixed copy: today's cap is spent. */
export const HEATMAP_SPENT_MESSAGE =
  "Today's heatmap tiles are used up. The air grid still shows the air.";
/** Fixed copy: Google did not send a usable tile. */
export const HEATMAP_UNAVAILABLE_MESSAGE =
  'This heatmap tile could not be loaded. The air grid still shows the air.';

export interface HeatmapTileService {
  /** True when the server switched tiles on (GOOGLE_HEATMAP=on) and holds a key. */
  readonly enabled: boolean;
  tile(tile: HeatmapTile): Promise<Result<Buffer>>;
}

/** What the service is built from. */
export interface HeatmapTileDeps {
  readonly fetch: typeof fetch;
  readonly google: GoogleMapsConfig;
  readonly now: () => number;
  readonly logger: Logger;
}

/** Tiles switched off: every tile is a 404. */
const TILES_OFF: HeatmapTileService = {
  enabled: false,
  tile: () => Promise.resolve(err(appError('NOT_FOUND', HEATMAP_OFF_MESSAGE))),
};

/** Tiles from Google, cached and capped. */
function googleTiles(deps: HeatmapTileDeps, apiKey: string): HeatmapTileService {
  const { now, logger } = deps;
  const limits = new Map([[TILES_BUDGET, deps.google.heatmapDailyLimit]]);
  const budget = createDailyBudget({ limits, now });
  const ttlMs = TILE_TTL_SECONDS * SECOND_MS;
  const cache = createLruCache<Buffer>({ maxEntries: MAX_CACHED_TILES, ttlMs, now });
  const once = createSingleFlight<Result<Buffer>>();

  const load = async ({ z, x, y }: HeatmapTile, key: string): Promise<Result<Buffer>> => {
    if (!budget.available(TILES_BUDGET)) return err(appError('UNAVAILABLE', HEATMAP_SPENT_MESSAGE));
    budget.spend(TILES_BUDGET);
    const endpoint = `${GOOGLE_MAPS_URLS.heatmapTiles}/${z}/${x}/${y}`;
    const png = await fetchUpstreamPng(deps.fetch, endpoint, { key: apiKey });
    if (png.ok) {
      cache.set(key, png.value);
      return png;
    }
    const hint = png.error.internalHint ?? 'none';
    logger.log('WARNING', 'heatmap tile failed', { hint });
    return err(appError(png.error.code, HEATMAP_UNAVAILABLE_MESSAGE, hint));
  };

  return {
    enabled: true,
    tile(tile) {
      const key = `${tile.z}/${tile.x}/${tile.y}`;
      const hit = cache.get(key);
      return hit === undefined ? once(key, () => load(tile, key)) : Promise.resolve(ok(hit));
    },
  };
}

/**
 * The heatmap tile service: Google's when switched on with a key, else the switched-off stand-in.
 * @example
 * const heatmap = createHeatmapTiles({ fetch, google: config.googleMaps, now: Date.now, logger });
 */
export function createHeatmapTiles(deps: HeatmapTileDeps): HeatmapTileService {
  const { apiKey, heatmap } = deps.google;
  return apiKey === undefined || !heatmap ? TILES_OFF : googleTiles(deps, apiKey);
}
