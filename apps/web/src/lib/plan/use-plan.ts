/**
 * The plan for the household: fetch the forecast, then compute the plan here in the browser.
 *
 * Responsibility: one hook that asks the server for the hourly air series of the household's place
 * (GET /api/air), runs core's `buildPlan` on it and reports loading, an error with a retry, or the
 * plan. When the server cannot be reached at all, the plan is built from core's labelled typical
 * winter day and says so, so a family on a bad connection still gets an honest plan. Boundary: no
 * markup; the page decides how each state looks.
 */
import { useEffect, useMemo, useState } from 'react';
import type { AppError, Result } from '@hawa-ghadi/core';
import { typicalWinterDay } from '@hawa-ghadi/core/domain';
import { buildPlan } from '@hawa-ghadi/core/engine';
import type { AirSeries, Household, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { NETWORK_STATUS, fetchAir } from '../api';
import { browserToday } from '../format';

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

/** One air request's result, tagged with the request it answers so a stale answer is never shown. */
interface Loaded {
  readonly key: string;
  readonly outcome: AirOutcome;
}

/** Said when the plan cannot be built and the engine gave no reason (should not happen). */
const PLAN_FAILED_MESSAGE = 'We could not build your plan. Please try again.';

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
  const { lat, lon } = household.place;
  const key = `${lat},${lon},${attempt}`;

  useEffect(() => {
    const controller = new AbortController();
    void fetchAir(lat, lon, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.ok) {
        setLoaded({ key, outcome: { kind: 'series', air: result.value } });
      } else if (result.error.status === NETWORK_STATUS) {
        // The plan's `airSource` says "typical-winter-day", which the page labels for the family.
        const air = typicalWinterDay(lat, lon, today);
        setLoaded({ key, outcome: { kind: 'series', air } });
      } else {
        setLoaded({ key, outcome: { kind: 'failed', message: result.error.message } });
      }
    });
    return () => controller.abort();
  }, [lat, lon, today, key]);

  const outcome = loaded?.key === key ? loaded.outcome : undefined;
  // Efficiency: the plan is rebuilt only when the household or the forecast changes, never when a
  // tab or a day is switched, so the dial and every card keep the same object between renders.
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
