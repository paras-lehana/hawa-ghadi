/**
 * The air map's grid: this hour's PM2.5 and index for the 7 × 7 forecast cells around a place.
 *
 * Responsibility: refuse positions outside India like /api/air, ask Open-Meteo for all 49 cells in
 * one call (it takes comma-separated coordinate lists and answers in the same order), rate each
 * cell through core, and keep a centre's grid for 30 minutes, with concurrent requests sharing one
 * call. Boundary: no fallback; a failed grid is an error the map reports, since an invented map
 * would mislead.
 */
import {
  type AirGrid,
  CELL_STEP_DEG,
  type Cell,
  type Result,
  airGridSchema,
  appError,
  cellKey,
  err,
  gridAround,
  gridCell,
  isInsideIndia,
  ok,
  snapToCell,
} from '@hawa-ghadi/core';
import { z } from 'zod';
import { OUTSIDE_INDIA_MESSAGE } from '../air/air-service.js';
import { CAMS_ATTRIBUTION, concentrationOrGap } from '../air/open-meteo-air.js';
import { fetchUpstreamReply } from '../air/upstream.js';
import type { Logger } from '../logger.js';
import { createLruCache } from '../services/lru-cache.js';
import { createSingleFlight } from '../services/single-flight.js';
import { MINUTE_MS } from '../time.js';

/** "current" moves hourly; half an hour keeps a map close to it while sparing the upstream. */
const GRID_TTL_MS = 30 * MINUTE_MS;
/** Centres kept at once; a grid is 49 short cells. */
const MAX_CACHED_GRIDS = 100;

/** Fixed copy for a failed grid, pointing to what still works. */
export const AIR_GRID_UNAVAILABLE_MESSAGE =
  'The air map is unavailable right now. The air clock still shows the forecast.';

/** One position's values this hour. */
const positionSchema = z.object({
  current: z.object({
    time: z.string().min(1),
    pm2_5: z.number().nullable(),
    pm10: z.number().nullable(),
  }),
});

export interface AirGridService {
  /** The grid around (lat, lon): cached or live; refused outside India. */
  grid(lat: number, lon: number): Promise<Result<AirGrid>>;
}

/** What the service is built from. */
export interface AirGridDeps {
  readonly fetch: typeof fetch;
  /** Open-Meteo's air-quality endpoint (config.upstreams.airQuality). */
  readonly url: string;
  readonly now: () => number;
  readonly logger: Logger;
}

/** The grid for `cells` from one upstream call; a cell without PM2.5 is left out. */
async function fetchGrid(deps: AirGridDeps, cells: readonly Cell[]): Promise<Result<AirGrid>> {
  const reply = await fetchUpstreamReply({
    fetch: deps.fetch,
    endpoint: deps.url,
    params: {
      latitude: cells.map((cell) => cell.lat).join(','),
      longitude: cells.map((cell) => cell.lon).join(','),
      current: 'pm2_5,pm10',
      timezone: 'auto',
    },
    // Exactly one entry per position, or values could land on the wrong cells.
    schema: z.array(positionSchema).length(cells.length),
    label: 'air-grid',
  });
  if (!reply.ok) return reply;
  const rated = cells.flatMap((cell, index) => {
    const current = reply.value[index]?.current;
    const pm25 = concentrationOrGap(current?.pm2_5);
    return pm25 === null ? [] : [gridCell(cell, pm25, concentrationOrGap(current?.pm10))];
  });
  const grid = airGridSchema.safeParse({
    hour: reply.value[0]?.current.time,
    stepDeg: CELL_STEP_DEG,
    cells: rated,
    attribution: CAMS_ATTRIBUTION,
  });
  if (grid.success) return ok(grid.data);
  return err(appError('UPSTREAM_FAILURE', undefined, 'air-grid reply has no usable cell'));
}

/**
 * The air grid service with its cache.
 * @example
 * const grid = createAirGrid({ fetch, url: config.upstreams.airQuality, now: Date.now, logger });
 */
export function createAirGrid(deps: AirGridDeps): AirGridService {
  const cache = createLruCache<AirGrid>({
    maxEntries: MAX_CACHED_GRIDS,
    ttlMs: GRID_TTL_MS,
    now: deps.now,
  });
  const once = createSingleFlight<Result<AirGrid>>();
  const load = async (centre: Cell, key: string): Promise<Result<AirGrid>> => {
    const grid = await fetchGrid(deps, gridAround(centre));
    if (grid.ok) {
      cache.set(key, grid.value);
      return grid;
    }
    const hint = grid.error.internalHint ?? 'none';
    deps.logger.log('WARNING', 'air grid failed', { hint });
    return err(appError(grid.error.code, AIR_GRID_UNAVAILABLE_MESSAGE, hint));
  };
  return {
    async grid(lat, lon) {
      // Refused before any cache or upstream work, as /api/air does.
      if (!isInsideIndia(lat, lon))
        return err(appError('VALIDATION_FAILED', OUTSIDE_INDIA_MESSAGE));
      const centre = snapToCell(lat, lon);
      const key = cellKey(centre);
      const hit = cache.get(key);
      return hit === undefined ? once(key, () => load(centre, key)) : ok(hit);
    },
  };
}
