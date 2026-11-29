/**
 * Daily budget guard — keeps every model under its free-tier requests-per-day quota.
 *
 * Responsibility: count attempts per model for the current quota day and report a model spent at
 * its limit (default 450 = 90% of 500 RPD), so failover skips it and, when all are spent, the
 * services answer offline with reason `daily_quota`. The day turns over at midnight Pacific time,
 * when Google resets the quota. Boundary: in memory, per process; the clock is injected.
 */
import { localDate } from '../time.js';

/** Google resets the Gemini API's requests-per-day quota at midnight Pacific time. */
const QUOTA_TIME_ZONE = 'America/Los_Angeles';

export interface DailyBudget {
  /** True while `model` has requests left today; unknown models are never limited. */
  available(model: string): boolean;
  /** Records one attempt (Google counts failed ones too). */
  spend(model: string): void;
}

/**
 * A guard over per-model daily `limits`.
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
  const usedToday = (model: string): number => used.get(model) ?? 0;
  return {
    available(model) {
      rollOver();
      return usedToday(model) < (limits.get(model) ?? Number.POSITIVE_INFINITY);
    },
    spend(model) {
      rollOver();
      used.set(model, usedToday(model) + 1);
    },
  };
}
