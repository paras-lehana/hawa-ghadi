/**
 * Low-mid-high estimates: the arithmetic every ledger number goes through.
 *
 * Responsibility: evaluate a quantity under three consistent scenarios (every factor at its low
 * end, its middle, its high end) and wrap the three results as an ordered `Range`. Evaluating
 * each scenario end to end, rather than adding ranges, keeps a saving (current minus planned)
 * honest: both sides use the same breathing rate and the same ratio. Boundary: pure helpers;
 * the factor tables live in the domain.
 */
import { roundTo } from './format.js';
import type { Range } from './schemas/common.js';

export type RangePick = 'low' | 'mid' | 'high';
export const RANGE_PICKS: readonly RangePick[] = ['low', 'mid', 'high'];

/**
 * A range from one function evaluated at the three picks; sorted so low <= mid <= high even
 * where a factor works in opposite directions (air exchange raises outdoor smoke and dilutes indoor smoke).
 * @example
 * rangeOf((pick) => ({ low: 1, mid: 2, high: 4 })[pick]); // { low: 1, mid: 2, high: 4 }
 */
export function rangeOf(evaluate: (pick: RangePick) => number): Range {
  const [low = 0, mid = 0, high = 0] = RANGE_PICKS.map(evaluate).sort((p, q) => p - q);
  return { low, mid, high };
}

/**
 * The sum of ranges, scenario by scenario.
 * @example
 * sumRanges([{ low: 1, mid: 2, high: 3 }, { low: 1, mid: 1, high: 1 }]); // { low: 2, mid: 3, high: 4 }
 */
export function sumRanges(ranges: readonly Range[]): Range {
  return rangeOf((pick) => ranges.reduce((sum, range) => sum + range[pick], 0));
}

/**
 * A range scaled by a factor (a factor of 7 turns a day into a week).
 * @example
 * scaleRange({ low: 1, mid: 2, high: 3 }, 7); // { low: 7, mid: 14, high: 21 }
 */
export function scaleRange(range: Range, factor: number): Range {
  return rangeOf((pick) => range[pick] * factor);
}

/**
 * A saving: `before` minus `after`, scenario by scenario (negative where the change costs more).
 * @example
 * savingRange({ low: 5, mid: 6, high: 8 }, { low: 2, mid: 3, high: 4 }); // { low: 3, mid: 3, high: 4 }
 */
export function savingRange(before: Range, after: Range): Range {
  return rangeOf((pick) => before[pick] - after[pick]);
}

/**
 * A range rounded to a number of decimals (rounding keeps the order, so the contract still holds).
 * @example
 * roundRange({ low: 1.26, mid: 2.5, high: 3.74 }, 1); // { low: 1.3, mid: 2.5, high: 3.7 }
 */
export function roundRange(range: Range, decimals: number): Range {
  return rangeOf((pick) => roundTo(range[pick], decimals));
}

/** A range of one value (a number with no spread). */
export function pointRange(value: number): Range {
  return { low: value, mid: value, high: value };
}

/** Nothing in every scenario: the effect of a change that changes nothing. */
export const ZERO_RANGE: Range = pointRange(0);
