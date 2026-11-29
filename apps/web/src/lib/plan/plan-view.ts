/**
 * Read-only views over a plan and its household: one day's items, who and what an outing is, the
 * household in one line, and the dose one move saves (a subtraction of two engine values).
 */
import type {
  Decision,
  Household,
  HouseholdPlan,
  PlanDay,
  Range,
  Routine,
  TraceEntry,
} from '@hawa-ghadi/core/schemas';
import { PERCENT_PER_SHARE, countWords } from './numbers';

/** An outing with the household's own name for it. */
export interface OutingInfo {
  readonly routine: Routine | undefined;
  readonly title: string;
  readonly who: string;
}

/** What one move saves one person: a subtraction of the engine's own numbers. */
export interface SavedDose {
  readonly personId: string;
  readonly name: string;
  readonly current: Range;
  readonly suggested: Range;
  readonly savedUg: number;
  readonly savedPct: number;
}

/**
 * The items of one planned day: hours, windows, decisions or doses.
 * @example
 * forDay(plan.hours, 'tomorrow').length; // 24
 */
export function forDay<T extends { readonly day: PlanDay }>(
  items: readonly T[],
  day: PlanDay,
): readonly T[] {
  return items.filter((item) => item.day === day);
}

/**
 * The household in one line, under the plan's title.
 * @example
 * householdSummary(household); // 'For Dwarka: 4 people, 4 outings.'
 */
export function householdSummary(household: Household): string {
  const people = countWords(household.people.length, 'person', 'people');
  const outings = countWords(household.routines.length, 'outing', 'outings');
  return `For ${household.place.name}: ${people}, ${outings}.`;
}

/**
 * The household's name for a person.
 * @example
 * personName(household, 'p1'); // 'Dadi'
 */
export function personName(household: Household, personId: string): string {
  return household.people.find((person) => person.id === personId)?.label ?? personId;
}

/**
 * The household's title and company for an outing.
 * @example
 * outingInfo(household, 'r1'); // { title: 'Evening walk', who: 'Dadi' }
 */
export function outingInfo(household: Household, routineId: string): OutingInfo {
  const routine = household.routines.find((item) => item.id === routineId);
  const who = (routine?.personIds ?? []).map((id) => personName(household, id)).join(', ');
  return { routine, title: routine?.label ?? routineId, who };
}

/**
 * Trace entries by id, for the "Why this?" lists.
 * @example
 * traceFor(plan, decision.traceIds); // [{ id, rule, inputs, formula, sourceIds, grade }, …]
 */
export function traceFor(plan: HouseholdPlan, ids: readonly string[]): readonly TraceEntry[] {
  // A plan carries at most 120 trace entries and a card cites at most 12, so a
  // direct lookup per id beats building a map for every card.
  return ids.flatMap((id) => plan.trace.filter((entry) => entry.id === id));
}

/**
 * Each person's dose on an outing as it is now and as suggested, with the saving.
 * @example
 * savedDoses(household, decision)[0]?.savedPct; // 38
 */
export function savedDoses(household: Household, decision: Decision): readonly SavedDose[] {
  return decision.perPerson.map((line) => {
    const savedUg = line.currentUg.mid - line.suggestedUg.mid;
    return {
      personId: line.personId,
      name: personName(household, line.personId),
      current: line.currentUg,
      suggested: line.suggestedUg,
      savedUg,
      savedPct: line.currentUg.mid > 0 ? (savedUg / line.currentUg.mid) * PERCENT_PER_SHARE : 0,
    };
  });
}
