/**
 * The air grid around home for the air map: asked for once per place, with a state for each
 * thing the section can show.
 *
 * Responsibility: GET /api/air/grid for the household's place, keep only the answer for the place
 * and attempt it was asked for (as `usePlan` does), and say what to show: the grid, nothing (the
 * server has no grid for this place), or an error with a retry. Boundary: no markup.
 */
import { useEffect, useState } from 'react';
import type { AirGrid } from '@hawa-ghadi/core/schemas';
import { type ApiResult, fetchAirGrid } from '../api';
import { useLatestRequest } from '../plan/use-latest-request';

export type AirGridState =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly grid: AirGrid }
  | { readonly status: 'empty' }
  | { readonly status: 'error'; readonly message: string; readonly retry: () => void };

/** One grid request's answer, tagged with the request it answers so a stale one is never shown. */
interface Loaded {
  readonly key: string;
  readonly result: ApiResult<AirGrid>;
}

/**
 * The air map's state for a place.
 * @example
 * const state = useAirGrid(28.59, 77.05);
 * if (state.status === 'ready') draw(state.grid);
 */
export function useAirGrid(lat: number, lon: number): AirGridState {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | undefined>(undefined);
  const run = useLatestRequest();
  const key = `${lat},${lon},${attempt}`;

  // A new place or a retry asks again; `run` drops the answer to the request before it.
  useEffect(() => {
    run(
      (signal) => fetchAirGrid(lat, lon, signal),
      (result) => setLoaded({ key, result }),
    );
  }, [run, lat, lon, key]);

  const result = loaded?.key === key ? loaded.result : undefined;
  if (result === undefined) return { status: 'loading' };
  if (result.ok) return { status: 'ready', grid: result.value };
  if (result.error.code === 'NOT_FOUND') return { status: 'empty' };
  const retry = (): void => setAttempt((count) => count + 1);
  return { status: 'error', message: result.error.message, retry };
}
