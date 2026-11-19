/**
 * The Swaps tab's "what if": ranking, one choice per group and the weekly totals of the ticked swaps.
 *
 * Responsibility: pure rules the checkboxes use. Swaps in one group are alternatives for the same
 * thing (core's `group`), so ticking one clears the others in its group, which is what stops the
 * weekly ledger counting a change twice. Totals add the engine's weekly ranges end to end.
 * Boundary: no markup; every figure is the engine's, summed.
 */
import { sumRanges } from '@hawa-ghadi/core/engine';
import type { Range, Swap } from '@hawa-ghadi/core/schemas';

export interface SwapTotals {
  readonly breatheLessUg: Range;
  readonly emitLessPm25G: Range;
  readonly emitLessCo2Kg: Range;
  /** ₹ per week summed over the ticked swaps whose price is known (positive = costs more). */
  readonly costInr: number;
  /** Ticked swaps with no known price, so the cost line can say it is incomplete. */
  readonly unpriced: number;
}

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
 * Weekly totals of the ticked swaps.
 * @example
 * swapTotals(swaps, new Set([swaps[0].id])).breatheLessUg; // that swap's weekly range
 */
export function swapTotals(swaps: readonly Swap[], ticked: ReadonlySet<string>): SwapTotals {
  const chosen = swaps.filter((swap) => ticked.has(swap.id));
  const priced = chosen.flatMap((swap) =>
    swap.costInrPerWeek === null ? [] : [swap.costInrPerWeek],
  );
  return {
    breatheLessUg: sumRanges(chosen.map((swap) => swap.breatheLessUgPerWeek)),
    emitLessPm25G: sumRanges(chosen.map((swap) => swap.emitLessPm25GPerWeek)),
    emitLessCo2Kg: sumRanges(chosen.map((swap) => swap.emitLessCo2KgPerWeek)),
    costInr: priced.reduce((total, cost) => total + cost, 0),
    unpriced: chosen.length - priced.length,
  };
}
