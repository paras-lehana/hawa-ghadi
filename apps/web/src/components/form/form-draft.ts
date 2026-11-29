/**
 * Applies what the family reader proposed (a `ProfileDraft`) to the household form.
 *
 * Responsibility: turn the draft's people and outings into the form's own shapes (ids, people
 * named on an outing matched by their label, a flexible outing given a window around its time)
 * and merge the home details it found. Runs only when the reader presses Apply. Boundary: pure;
 * the place is not set here (the draft only has words), it becomes a search the form runs.
 */
import { clockOf } from '@hawa-ghadi/core';
import {
  type Language,
  MINUTES_PER_DAY,
  type Person,
  type ProfileDraft,
  type Routine,
  type Timing,
  minutesOfDay,
} from '@hawa-ghadi/core/schemas';
import type { FormState } from './form-state';

/** A flexible outing may move two hours either way until the family widens or narrows it. */
export const FLEX_WINDOW_MIN = 120;

/**
 * A clock time moved by some minutes, kept within the same day.
 * @example
 * shiftTime('07:30', -120); // '05:30'
 * shiftTime('23:00', 120); // '23:59'
 */
export function shiftTime(hhmm: string, minutes: number): string {
  return clockOf(Math.min(MINUTES_PER_DAY - 1, Math.max(0, minutesOfDay(hhmm) + minutes)));
}

/**
 * The window a flexible outing opens with: FLEX_WINDOW_MIN either side of its usual start.
 * @example
 * flexibleAround('07:30'); // { kind: 'flexible', earliest: '05:30', latest: '09:30' }
 */
export function flexibleAround(start: string): Timing {
  return {
    kind: 'flexible',
    earliest: shiftTime(start, -FLEX_WINDOW_MIN),
    latest: shiftTime(start, FLEX_WINDOW_MIN),
  };
}

function draftPeople(draft: ProfileDraft): Person[] {
  return draft.people.map((p, i) => ({ id: `p${i + 1}`, ...p }));
}

function draftRoutines(draft: ProfileDraft, people: readonly Person[]): Routine[] {
  const byLabel = new Map(people.map((p) => [p.label.trim().toLowerCase(), p.id]));
  const first = people[0]?.id;
  return draft.routines.map((r, i): Routine => {
    const named = r.peopleLabels.flatMap((label) => byLabel.get(label.trim().toLowerCase()) ?? []);
    return {
      id: `r${i + 1}`,
      kind: r.kind,
      label: r.label,
      personIds: named.length > 0 ? named : first === undefined ? [] : [first],
      start: r.start,
      durationMin: r.durationMin,
      timing: r.flexible ? flexibleAround(r.start) : { kind: 'fixed' },
      mode: r.mode,
      distanceKm: r.distanceKm,
      // A school bus runs on the school's route and time; the family cannot change how it travels.
      modeCanChange: r.mode !== 'school-bus',
    };
  });
}

function draftHome(state: FormState, draft: ProfileDraft): FormState['home'] {
  const home = state.home;
  const found = draft.home ?? {};
  // A purifier with an unknown rating leaves the CADR box empty, so the form asks for the label value.
  const unknownCadr = home.purifierCadrM3h > 0 ? home.purifierCadrM3h : Number.NaN;
  const cadr =
    found.purifier === undefined ? home.purifierCadrM3h : found.purifier ? unknownCadr : 0;
  return {
    ...home,
    windowSeal: found.windowSeal ?? home.windowSeal,
    cooking: found.cooking ?? home.cooking,
    habits: found.habits ?? home.habits,
    budget: found.budget ?? home.budget,
    purifierCadrM3h: cadr,
  };
}

/**
 * The form after Apply: people and outings replaced when the draft has any, home details merged.
 * @example
 * applyDraft(emptyForm(), draft, 'hi').people[0]?.label; // 'Dadi'
 */
export function applyDraft(state: FormState, draft: ProfileDraft, language: Language): FormState {
  const people = draft.people.length > 0 ? draftPeople(draft) : [...state.people];
  const routines = draft.routines.length > 0 ? draftRoutines(draft, people) : [...state.routines];
  return { ...state, people, routines, home: draftHome(state, draft), language };
}
