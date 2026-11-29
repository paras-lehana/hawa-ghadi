/**
 * The Swaps tab's "what if": ranking, one choice per group, and the ticked swaps' weekly totals.
 *
 * Responsibility: swaps in one group are alternatives for the same thing (core's `group`), so
 * ticking one clears the others in its group; that keeps the weekly totals from counting a change
 * twice. Boundary: pure; totals add the engine's weekly ranges end to end.
 */
import { sumRanges } from '@hawa-ghadi/core/engine';
import type { Swap } from '@hawa-ghadi/core/schemas';
import type { WeeklyCost, WeeklyLedger } from './ledger-lines';
import { countWords } from './numbers';

export interface SwapTotals {
  readonly count: number;
  readonly ledger: WeeklyLedger;
  /** ₹ summed over the ticked swaps whose price is known, and how many have none. */
  readonly cost: WeeklyCost;
}

/** Shown, and announced, while no swap is ticked. */
export const NOTHING_TICKED = 'Nothing ticked yet.';

/**
 * Swaps best first: most breathing saved, then most street PM2.5 saved.
 * @example
 * rankSwaps(plan.swaps)[0]?.title; // the biggest breathing win
 */
export function rankSwaps(swaps: readonly Swap[]): readonly Swap[] {
  return [...swaps].sort(
    (a, b) =>
      b.breatheLessUgPerWeek.mid - a.breatheLessUgPerWeek.mid ||
      b.emitLessPm25GPerWeek.mid - a.emitLessPm25GPerWeek.mid,
  );
}

/**
 * The ticked ids after the family ticks or clears one swap: at most one per group.
 * @example
 * toggleSwap(new Set(['a']), swapInSameGroupAsA, swaps, true); // Set { swapInSameGroupAsA.id }
 */
export function toggleSwap(
  ticked: ReadonlySet<string>,
  swap: Swap,
  swaps: readonly Swap[],
  on: boolean,
): ReadonlySet<string> {
  const rivals = new Set(swaps.filter((s) => s.group === swap.group).map((s) => s.id));
  const next = new Set([...ticked].filter((id) => !rivals.has(id)));
  if (on) next.add(swap.id);
  return next;
}

/**
 * A swap's own money line: its weekly price, or null when it is not known.
 * @example
 * swapCost(swap); // { inrPerWeek: 120, unpriced: 0 }
 */
export function swapCost(swap: Swap): WeeklyCost {
  return { inrPerWeek: swap.costInrPerWeek, unpriced: 0 };
}

/**
 * Weekly totals of the ticked swaps.
 * @example
 * swapTotals(swaps, new Set([swaps[0].id])).ledger; // that swap's weekly ranges
 */
export function swapTotals(swaps: readonly Swap[], ticked: ReadonlySet<string>): SwapTotals {
  const chosen = swaps.filter((swap) => ticked.has(swap.id));
  const priced = chosen.flatMap((swap) =>
    swap.costInrPerWeek === null ? [] : [swap.costInrPerWeek],
  );
  return {
    count: chosen.length,
    ledger: {
      breatheLessUgPerWeek: sumRanges(chosen.map((swap) => swap.breatheLessUgPerWeek)),
      emitLessPm25GPerWeek: sumRanges(chosen.map((swap) => swap.emitLessPm25GPerWeek)),
      emitLessCo2KgPerWeek: sumRanges(chosen.map((swap) => swap.emitLessCo2KgPerWeek)),
    },
    cost: {
      inrPerWeek: priced.reduce((total, cost) => total + cost, 0),
      unpriced: chosen.length - priced.length,
    },
  };
}

/**
 * The line above the totals.
 * @example
 * tickedWords(2); // '2 swaps ticked:'
 */
export function tickedWords(count: number): string {
  return `${countWords(count, 'swap', 'swaps')} ticked:`;
}
