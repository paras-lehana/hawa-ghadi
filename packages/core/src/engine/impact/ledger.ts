/**
 * The whole plan's weekly ledger: what following every suggestion keeps out of the lungs and off the street.
 *
 * Responsibility: add up the suggested outing decisions (the mean saving of the planned days times
 * the days a week the outing happens) and the best home swap of each group, and nothing else. A
 * change is counted once: an outing's way of travelling is already inside its decision, so routine
 * swaps (which are alternatives to it) stay out; home swaps are alternatives within their group
 * (two purifier options, two fuels), so only the first, best-ranked one of each group counts.
 * Boundary: pure; the swaps' own weekly ranges stay what "what if" adds up on the web.
 */
import { ROUTINE_KIND_DEFAULTS } from '../../domain/exposure/routine-kinds.js';
import { roundRange, savingRange, scaleRange, sumRanges } from '../../range.js';
import type { Range } from '../../schemas/common.js';
import type { Routine } from '../../schemas/household.js';
import type { Decision, HouseholdPlan, Swap } from '../../schemas/plan.js';

type Ledger = HouseholdPlan['ledger'];

export interface LedgerInput {
  readonly decisions: readonly Decision[];
  readonly routines: readonly Routine[];
  /** Home swaps, best first. */
  readonly homeSwaps: readonly Swap[];
}

/** One routine's weekly saving across the ledgers, from its decisions on the planned days. */
function routineWeek(routine: Routine, decisions: readonly Decision[]): Ledger | undefined {
  const own = decisions.filter((decision) => decision.routineId === routine.id);
  if (own.length === 0) return undefined;
  const week = (saving: (decision: Decision) => Range): Range =>
    scaleRange(
      sumRanges(own.map(saving)),
      ROUTINE_KIND_DEFAULTS[routine.kind].daysPerWeek / own.length,
    );
  return {
    breatheLessUgPerWeek: week((d) => savingRange(d.current.doseUg, d.suggested.doseUg)),
    emitLessPm25GPerWeek: week((d) => savingRange(d.current.emitPm25G, d.suggested.emitPm25G)),
    emitLessCo2KgPerWeek: week((d) => savingRange(d.current.emitCo2Kg, d.suggested.emitCo2Kg)),
  };
}

/**
 * The weekly ledger.
 * @example
 * buildLedger({ decisions, routines, homeSwaps }).breatheLessUgPerWeek.mid; // 1840
 */
export function buildLedger({ decisions, routines, homeSwaps }: LedgerInput): Ledger {
  const weeks = routines.flatMap((routine) => routineWeek(routine, decisions) ?? []);
  const firstPerGroup = new Map<string, Swap>();
  for (const swap of homeSwaps) {
    if (!firstPerGroup.has(swap.group)) firstPerGroup.set(swap.group, swap);
  }
  const swaps = [...firstPerGroup.values()];
  return {
    breatheLessUgPerWeek: roundRange(
      sumRanges([
        ...weeks.map((w) => w.breatheLessUgPerWeek),
        ...swaps.map((s) => s.breatheLessUgPerWeek),
      ]),
      0,
    ),
    emitLessPm25GPerWeek: roundRange(
      sumRanges([
        ...weeks.map((w) => w.emitLessPm25GPerWeek),
        ...swaps.map((s) => s.emitLessPm25GPerWeek),
      ]),
      2,
    ),
    emitLessCo2KgPerWeek: roundRange(
      sumRanges([
        ...weeks.map((w) => w.emitLessCo2KgPerWeek),
        ...swaps.map((s) => s.emitLessCo2KgPerWeek),
      ]),
      2,
    ),
  };
}
