/**
 * Read-only views over a plan: what belongs to one day, who and what an outing is, and the dose
 * one move saves.
 *
 * Responsibility: small pure selectors the tabs share, so each component receives exactly the slice
 * it draws. Boundary: nothing here builds or changes a plan; the one derived figure, the dose
 * saved by a move, is a plain subtraction of two engine values and is labelled that way.
 */
import type {
  AirWindow,
  Decision,
  DoseLine,
  Household,
  HouseholdPlan,
  HourAir,
  PlanDay,
  Range,
  Routine,
  TraceEntry,
} from '@hawa-ghadi/core/schemas';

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

export function hoursOf(plan: HouseholdPlan, day: PlanDay): readonly HourAir[] {
  return plan.hours.filter((hour) => hour.day === day);
}

export function windowsOf(windows: readonly AirWindow[], day: PlanDay): readonly AirWindow[] {
  return windows.filter((span) => span.day === day);
}

export function decisionsOf(plan: HouseholdPlan, day: PlanDay): readonly Decision[] {
  return plan.decisions.filter((decision) => decision.day === day);
}

export function dosesOf(plan: HouseholdPlan, day: PlanDay): readonly DoseLine[] {
  return plan.doses.filter((dose) => dose.day === day);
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
  // Efficiency: a plan carries at most 120 trace entries and a card cites at most 12, so a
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
      savedPct: line.currentUg.mid > 0 ? (savedUg / line.currentUg.mid) * 100 : 0,
    };
  });
}
