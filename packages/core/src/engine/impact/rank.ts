/**
 * The order swaps are shown in: best first.
 *
 * Responsibility: one ordering for routine swaps and home swaps, so the plan, the ledger and the
 * facts the model sees agree on "the top three". A swap that improves more of the three ledgers
 * (inhaled PM2.5, street PM2.5, CO2) comes first; ties go to the larger inhaled saving, then the
 * larger street saving, then the larger CO2 saving, then the id (so the order never wobbles).
 * Boundary: pure; nothing is dropped here.
 */
import type { Range } from '../../schemas/common.js';
import type { Swap } from '../../schemas/plan.js';

/**
 * How many of the three ledgers (inhaled PM2.5, street PM2.5, CO2) get better: middle estimate
 * above zero. A swap that gets none better is not offered.
 * @example
 * betterLedgers([{ low: 1, mid: 2, high: 3 }, { low: -1, mid: -1, high: 0 }]); // 1
 */
export function betterLedgers(ledgers: readonly Range[]): number {
  return ledgers.filter((range) => range.mid > 0).length;
}

function improved(swap: Swap): number {
  return betterLedgers([
    swap.breatheLessUgPerWeek,
    swap.emitLessPm25GPerWeek,
    swap.emitLessCo2KgPerWeek,
  ]);
}

/**
 * Orders two swaps best first (a comparator for `sort`).
 * @example
 * swaps.sort(compareSwaps)[0]?.id; // the best swap
 */
export function compareSwaps(a: Swap, b: Swap): number {
  return (
    improved(b) - improved(a) ||
    b.breatheLessUgPerWeek.mid - a.breatheLessUgPerWeek.mid ||
    b.emitLessPm25GPerWeek.mid - a.emitLessPm25GPerWeek.mid ||
    b.emitLessCo2KgPerWeek.mid - a.emitLessCo2KgPerWeek.mid ||
    a.id.localeCompare(b.id)
  );
}

/**
 * The swaps best first (a new array).
 * @example
 * orderSwaps(swaps)[0]?.id; // 'purifier-buy'
 */
export function orderSwaps(swaps: readonly Swap[]): Swap[] {
  return [...swaps].sort(compareSwaps);
}
