/**
 * Validates the household form with core's own contract.
 *
 * Responsibility: one `householdSchema` parse (the same schema the server and share links use),
 * each issue turned into a field id (`['people', 0, 'label']` → `people-0-label`) and a message
 * written for a family, with bounds from core's limits, plus the checks the schema leaves to the
 * product (a place inside India, a reading not from the future). Boundary: pure; the form shows
 * the messages and moves focus to the first one.
 */
import type { Result } from '@hawa-ghadi/core';
import { isInsideIndia } from '@hawa-ghadi/core/domain';
import {
  type Household,
  MAX_AQI,
  MAX_CADR_M3H,
  MAX_CEILING_M,
  MAX_DISTANCE_KM,
  MAX_DURATION_MIN,
  MAX_READING_PM25_UGM3,
  MAX_ROOM_M2,
  MIN_DURATION_MIN,
  MINUTES_PER_DAY,
  householdSchema,
  minutesOfDay,
} from '@hawa-ghadi/core/schemas';
import { indiaNow } from '../../lib/format';
import { FORM_OUTSIDE_INDIA_MESSAGE } from '../../lib/geo';
import type { FormState } from './form-state';

// The describe box and the community tab import focusField from here.
export { focusField } from './focus-field';

/** Field id → message, in the order the fields appear. */
export type FieldErrors = Readonly<Record<string, string>>;

/**
 * Where a problem that names no field is shown: the outings section, which can take focus. Core's
 * household-wide rules (an outing names only people who live here; ids are unique) land here.
 */
const FORM_FALLBACK_FIELD_ID = 'routines';

/** Messages by the field's own key (the last part of its path). */
const MESSAGES: Readonly<Record<string, string>> = {
  place: 'Choose your place from the search results, or use your location.',
  people: 'Add at least one person.',
  label: 'Add a short name.',
  personIds: 'Tick who goes.',
  start: 'Pick a start time.',
  earliest: 'Pick the earliest start.',
  latest: 'Pick the latest start.',
  durationMin: `Enter minutes, from ${MIN_DURATION_MIN} to ${MAX_DURATION_MIN}.`,
  distanceKm: `Enter kilometres one way, up to ${MAX_DISTANCE_KM} (0 if it stays in one place).`,
  bedroomM2: `Enter the bedroom’s floor area in m², up to ${MAX_ROOM_M2}.`,
  ceilingM: `Enter the ceiling height in metres, up to ${MAX_CEILING_M}.`,
  purifierCadrM3h: `Enter the purifier’s CADR in m³/h, up to ${MAX_CADR_M3H} (0 if none).`,
  value: `Enter the reading: PM2.5 from 1 to ${MAX_READING_PM25_UGM3} µg/m³, or an AQI number from 1 to ${MAX_AQI}.`,
  at: 'Pick the time of the reading.',
};
const FALLBACK_MESSAGE = 'Check this detail.';
export const FUTURE_READING_MESSAGE = 'That time is still ahead. Enter when you read it.';

/**
 * The element id for a path in the household.
 * @example
 * fieldId(['routines', 1, 'timing', 'earliest']); // 'routines-1-timing-earliest'
 * fieldId([]); // 'routines'
 */
export function fieldId(path: readonly PropertyKey[]): string {
  return path.length === 0 ? FORM_FALLBACK_FIELD_ID : path.map(String).join('-');
}

/** Our words for a problem with one field, found by the field's own key. */
function fieldMessage(path: readonly PropertyKey[]): string {
  const key = path.at(-1);
  return (typeof key === 'string' ? MESSAGES[key] : undefined) ?? FALLBACK_MESSAGE;
}

/**
 * The field that shows a rule core checks on a whole outing: it must end before midnight, its
 * window must not run backwards, nobody is listed twice. Core reports these on the outing, not on
 * a field, so the first rule the outing breaks picks the field the family changes to fix it.
 */
function refinementFieldId(state: FormState, path: readonly PropertyKey[]): string {
  const [section, index] = path;
  const routine =
    section === 'routines' && typeof index === 'number' ? state.routines[index] : undefined;
  if (routine === undefined) return FORM_FALLBACK_FIELD_ID;
  const base = `routines-${String(index)}`;
  if (minutesOfDay(routine.start) + routine.durationMin > MINUTES_PER_DAY) return `${base}-start`;
  const { timing } = routine;
  if (timing.kind === 'flexible' && minutesOfDay(timing.earliest) > minutesOfDay(timing.latest)) {
    return `${base}-timing-earliest`;
  }
  return `${base}-personIds`;
}

/** A reading dated today in India must not be timed later than India's now: nobody can have read it yet. */
function readingIsAhead(reading: FormState['reading'], now: Date): boolean {
  const india = indiaNow(now);
  return (
    reading !== undefined &&
    reading.date === india.date &&
    minutesOfDay(reading.at) > minutesOfDay(india.clock)
  );
}

/**
 * The household when the form is complete, else every problem by field id.
 * @example
 * validateForm(emptyForm()); // { ok: false, error: { place: 'Choose your place…', 'people-0-label': … } }
 */
export function validateForm(
  state: FormState,
  now: Date = new Date(),
): Result<Household, FieldErrors> {
  const errors: Record<string, string> = {};
  if (state.place !== undefined && !isInsideIndia(state.place.lat, state.place.lon)) {
    errors['place'] = FORM_OUTSIDE_INDIA_MESSAGE;
  }
  const parsed = householdSchema.safeParse(state);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const rule = issue.code === 'custom';
      const id = rule ? refinementFieldId(state, issue.path) : fieldId(issue.path);
      errors[id] ??= rule ? issue.message : fieldMessage(issue.path);
    }
  }
  if (readingIsAhead(state.reading, now)) errors['reading-at'] ??= FUTURE_READING_MESSAGE;
  return parsed.success && Object.keys(errors).length === 0
    ? { ok: true, value: parsed.data }
    : { ok: false, error: errors };
}
