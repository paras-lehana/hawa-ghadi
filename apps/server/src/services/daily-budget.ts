/**
 * Daily budget guard: keeps every model, and every metered Google API, under its daily cap.
 *
 * Responsibility: count requests per name (a model, or a Google API such as place search) for the
 * current quota day and report a name spent at its limit, so model failover skips it and a spent
 * Google API hands over to its free fallback. Boundary: in memory, per process; the clock is
 * injected.
 */
import { localDate } from '@hawa-ghadi/core';

/** Google resets its APIs' daily quotas (the Gemini API's and Maps Platform's) at midnight Pacific time. */
const QUOTA_TIME_ZONE = 'America/Los_Angeles';

export interface DailyBudget {
  /** True while `name` has requests left today; unknown names are never limited. */
  available(name: string): boolean;
  /** Records one request (Google counts failed ones too). */
  spend(name: string): void;
}

/**
 * A guard over per-name daily `limits`.
 * @example
 * const budget = createDailyBudget({ limits: new Map([['gemini-3.5-flash-lite', 450]]), now: Date.now });
 */
export function createDailyBudget(options: {
  readonly limits: ReadonlyMap<string, number>;
  readonly now: () => number;
}): DailyBudget {
  const { limits, now } = options;
  let day = localDate(now(), QUOTA_TIME_ZONE);
  const used = new Map<string, number>();
  /** A new quota day starts with an empty count. */
  const rollOver = (): void => {
    const today = localDate(now(), QUOTA_TIME_ZONE);
    if (today === day) return;
    used.clear();
    day = today;
  };
  const usedToday = (name: string): number => used.get(name) ?? 0;
  return {
    available(name) {
      rollOver();
      return usedToday(name) < (limits.get(name) ?? Number.POSITIVE_INFINITY);
    },
    spend(name) {
      rollOver();
      used.set(name, usedToday(name) + 1);
    },
  };
}
