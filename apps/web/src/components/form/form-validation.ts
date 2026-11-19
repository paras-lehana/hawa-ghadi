/**
 * Validates the household form with core's own contract and sends the reader to the first problem.
 *
 * Responsibility: one `householdSchema` parse (the same schema the server and share links use),
 * each issue turned into a field id (`['people', 0, 'label']` → `people-0-label`) and a message
 * written for a family, bounds taken from core's limits; the checks the schema leaves to the
 * product (a place inside India, a reading not from the future) on top; then scroll + glow + focus
 * on the first invalid field. Boundary: no React; the form renders the messages.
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
import { clockTime, toIsoDay } from '../../lib/format';
import { FORM_OUTSIDE_INDIA_MESSAGE } from '../../lib/geo';
import type { FormState } from './form-state';

/** Field id → message, in the order the fields appear. */
export type FieldErrors = Readonly<Record<string, string>>;

/** How long the first invalid field glows (matches --duration-glow in tokens.css). */
export const ATTENTION_MS = 3000;
const ATTENTION_CLASS = 'field--attention';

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
  return path.length === 0 ? 'routines' : path.map(String).join('-');
}

/**
 * The field a refinement message belongs to. An outing's own rules (it must end before midnight,
 * its window must not run backwards, nobody listed twice) report on the outing as a whole, so
 * the first of these the outing breaks picks the field that shows the message.
 */
function refinementFieldId(state: FormState, path: readonly PropertyKey[]): string {
  const [section, index] = path;
  const routine =
    section === 'routines' && typeof index === 'number' ? state.routines[index] : undefined;
  if (routine === undefined) return fieldId([]);
  const base = `routines-${String(index)}`;
  if (minutesOfDay(routine.start) + routine.durationMin > MINUTES_PER_DAY) return `${base}-start`;
  const { timing } = routine;
  if (timing.kind === 'flexible' && minutesOfDay(timing.earliest) > minutesOfDay(timing.latest)) {
    return `${base}-timing-earliest`;
  }
  return `${base}-personIds`;
}

/** A reading dated today must not be timed later than now: nobody can have read it yet. */
function readingIsAhead(reading: FormState['reading'], now: Date): boolean {
  return (
    reading !== undefined &&
    reading.date === toIsoDay(now) &&
    minutesOfDay(reading.at) > minutesOfDay(clockTime(now))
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
      const custom = issue.code === 'custom';
      const id = custom ? refinementFieldId(state, issue.path) : fieldId(issue.path);
      const key = String(issue.path.at(-1) ?? 'routines');
      errors[id] ??= custom ? issue.message : (MESSAGES[key] ?? FALLBACK_MESSAGE);
    }
  }
  if (readingIsAhead(state.reading, now)) errors['reading-at'] ??= FUTURE_READING_MESSAGE;
  return parsed.success && Object.keys(errors).length === 0
    ? { ok: true, value: parsed.data }
    : { ok: false, error: errors };
}

/**
 * Scrolls a field into view, focuses it and makes it glow for three seconds (no alert()).
 * @example
 * focusField('people-0-label');
 */
export function focusField(id: string): void {
  const element = document.getElementById(id);
  if (element === null) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
  if (typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }
  element.focus({ preventScroll: true });
  const frame = element.closest('.field, fieldset') ?? element;
  frame.classList.add(ATTENTION_CLASS);
  window.setTimeout(() => frame.classList.remove(ATTENTION_CLASS), ATTENTION_MS);
}
