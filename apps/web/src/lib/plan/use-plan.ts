/**
 * The household's plan: fetch the hourly forecast, then build the plan here in the browser.
 *
 * Responsibility: ask the server for the air series of the household's place (GET /api/air), run
 * core's `buildPlan` on it and report loading, an error with a retry, or the plan. When the server
 * cannot be reached at all, the plan is built from core's labelled typical winter day, so a family
 * on a bad connection still gets an honest plan. Boundary: no markup; the page draws each state.
 */
import { useEffect, useMemo, useState } from 'react';
import type { AppError, Result } from '@hawa-ghadi/core';
import { typicalWinterDay } from '@hawa-ghadi/core/domain';
import { buildPlan } from '@hawa-ghadi/core/engine';
import type { AirSeries, Household, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { type ApiResult, NETWORK_STATUS, fetchAir } from '../api';
import { browserToday } from '../format';
import { useLatestRequest } from './use-latest-request';

type AirOutcome =
  | { readonly kind: 'series'; readonly air: AirSeries }
  | { readonly kind: 'failed'; readonly message: string };

export type PlanState =
  | { readonly status: 'loading' }
  | { readonly status: 'error'; readonly message: string; readonly retry: () => void }
  | {
      readonly status: 'ready';
      readonly plan: HouseholdPlan;
      readonly air: AirSeries;
      readonly today: string;
    };

/** One air request's outcome, tagged with the request it answers so a stale one is never shown. */
interface Loaded {
  readonly key: string;
  readonly outcome: AirOutcome;
}

/** Said when the plan cannot be built and the engine gave no reason (should not happen). */
const PLAN_FAILED_MESSAGE = 'We could not build your plan. Please try again.';

/** The forecast to plan from, or core's typical winter day when the server cannot be reached. */
function airOutcome(
  result: ApiResult<AirSeries>,
  place: { readonly lat: number; readonly lon: number },
  today: string,
): AirOutcome {
  if (result.ok) return { kind: 'series', air: result.value };
  if (result.error.status !== NETWORK_STATUS) {
    return { kind: 'failed', message: result.error.message };
  }
  // The plan's `airSource` then says "typical-winter-day", which the page labels for the family.
  return { kind: 'series', air: typicalWinterDay(place.lat, place.lon, today) };
}

/**
 * The plan state for a household.
 * @example
 * const state = usePlan(household);
 * if (state.status === 'ready') render(state.plan);
 */
export function usePlan(household: Household): PlanState {
  const [today] = useState(browserToday);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | undefined>(undefined);
  const run = useLatestRequest();
  const { lat, lon } = household.place;
  const key = `${lat},${lon},${attempt}`;

  // A new place or a retry starts a request; `run` aborts the one before it.
  useEffect(() => {
    run(
      (signal) => fetchAir(lat, lon, signal),
      (result) => setLoaded({ key, outcome: airOutcome(result, { lat, lon }, today) }),
    );
  }, [run, lat, lon, today, key]);

  const outcome = loaded?.key === key ? loaded.outcome : undefined;
  // Rebuilt only when the household or the forecast changes, never on a tab or day switch, so
  // the dial and every card keep the same plan object between renders.
  const built = useMemo<Result<HouseholdPlan, AppError> | undefined>(
    () =>
      outcome?.kind === 'series' ? buildPlan({ household, air: outcome.air, today }) : undefined,
    [household, outcome, today],
  );

  if (outcome === undefined) return { status: 'loading' };
  const retry = (): void => setAttempt((count) => count + 1);
  if (outcome.kind === 'failed') return { status: 'error', message: outcome.message, retry };
  if (built?.ok === true) {
    return { status: 'ready', plan: built.value, air: outcome.air, today };
  }
  return { status: 'error', message: built?.error.message ?? PLAN_FAILED_MESSAGE, retry };
}
