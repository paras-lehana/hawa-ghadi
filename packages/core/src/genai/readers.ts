/**
 * Readers: the small deterministic reads the profile guard and the offline reader share.
 *
 * Responsibility: fold text for matching, look words up in the Hinglish table, and read clock
 * times, ages, durations, distances and budgets out of a phrase with code, because a number the
 * model typed is only trusted when the family's own words say the same. Boundary: pure string
 * functions over the table in domain/genai/hinglish.ts; no schema or prompt knowledge.
 */
import { BUDGET_CAP_INR } from '../domain/exposure/indoor-model.js';
import {
  AFTERNOON_WORDS,
  AGE_BAND_UPPER,
  BUDGET_CONTEXT,
  BUDGET_WORDS,
  DISTANCE_UNITS,
  DURATION_UNITS,
  type Lexicon,
  MONTH_UNITS,
  MONTHS_PER_YEAR,
  MORNING_WORDS,
  RUPEE_AMOUNT,
  TIME_SUFFIX,
  YEAR_UNITS,
} from '../domain/genai/hinglish.js';
import { clockOf, MINUTES_PER_HOUR } from '../schemas/common.js';
import { type AgeBand, type Budget, BUDGETS } from '../schemas/household.js';
import { MAX_DISTANCE_KM, MAX_DURATION_MIN, MIN_DURATION_MIN } from '../schemas/limits.js';
import { foldForMatch } from '../security/normalise.js';

const PUNCTUATION = /[^\p{L}\p{M}\p{N}\s]/gu;
/** Sentence ends, commas that are not digit groups, and "aur"/"and": one subject per fragment. */
const FRAGMENT_BREAK = /[.!?।\n;]+|(?<!\d),|,(?!\d)|\b(?:aur|and)\b|और/;
/** A bare number is a time only with a colon, a time suffix or "at" before it. */
const CLOCK =
  /(?<![\d:.])(\d{1,2})(?:([:.])(\d{2}))?(?!\d)(?: ?(am|pm|a\.m\.|p\.m\.|baje|bje|बजे|pe|par|पर)(?![\p{L}]))?/gu;
const NOON = 12;
/** Hours 1-6 with no day-part word are read as afternoon or evening ("6 baje" for pick-up). */
const LAST_SMALL_HOUR = 6;
const BUDGET_STEPS: readonly (readonly [number, Budget])[] = BUDGETS.filter(
  (budget) => BUDGET_CAP_INR[budget] > 0 && Number.isFinite(BUDGET_CAP_INR[budget]),
).map((budget) => [BUDGET_CAP_INR[budget], budget] as const);

/** The questions the reader and the guard leave for the form, worded once so both agree. */
export const gaps = {
  start: (label: string): string => `Start time for ${label}`,
  distance: (label: string): string => `How far is ${label} (km)?`,
  mode: (label: string): string => `How does ${label} travel?`,
  age: (label: string): string => `Age of ${label}`,
} as const;

/** Match key for quotes: folded, punctuation as space, so "7:15, pe" finds "7 15 pe". */
export function quoteKey(text: string): string {
  return foldForMatch(text).replace(PUNCTUATION, ' ').replace(/\s+/g, ' ').trim();
}

/**
 * The fragments of a text, original spelling, in order; each is a slice of the text, so it works as
 * a quote. `continues` may fold a fragment into the one before it (a time that follows a comma).
 * @example
 * fragmentsOf('Dadi ki sair, shaam 6 baje'); // ['Dadi ki sair', 'shaam 6 baje']
 */
export function fragmentsOf(
  text: string,
  continues: (previous: string, next: string) => boolean = () => false,
): string[] {
  let cursor = 0;
  const spans = text
    .split(FRAGMENT_BREAK)
    .map((piece) => piece.trim())
    .filter((piece) => piece !== '')
    .map((piece) => {
      const start = text.indexOf(piece, cursor);
      cursor = start + piece.length;
      return { start, end: cursor };
    });
  const merged: { start: number; end: number }[] = [];
  for (const span of spans) {
    const last = merged.at(-1);
    if (
      last !== undefined &&
      continues(text.slice(last.start, last.end), text.slice(span.start, span.end))
    )
      last.end = span.end;
    else merged.push(span);
  }
  return merged.map(({ start, end }) => text.slice(start, end));
}

/** First table entry whose pattern matches the folded text. */
export function lookup<V>(table: Lexicon<V>, folded: string): V | undefined {
  return table.find(([pattern]) => pattern.test(folded))?.[1];
}

/** Every distinct value of the entries that match, in table order. */
export function lookupAll<V>(table: Lexicon<V>, folded: string): V[] {
  return [...new Set(table.filter(([pattern]) => pattern.test(folded)).map(([, value]) => value))];
}

/** Hour of the day for a number and its context words. */
function hour24(hour: number, suffix: string | undefined, folded: string): number {
  if (suffix === 'pm' || suffix === 'p.m.') return hour < NOON ? hour + NOON : hour;
  if (suffix === 'am' || suffix === 'a.m.') return hour === NOON ? 0 : hour;
  if (MORNING_WORDS.test(folded)) return hour;
  const afternoon = AFTERNOON_WORDS.test(folded) || (hour >= 1 && hour <= LAST_SMALL_HOUR);
  return afternoon && hour < NOON ? hour + NOON : hour;
}

/**
 * Clock times written in a phrase, as HH:MM, in order. "7:15", "9 baje", "subah 7 baje" and
 * "6 pm" count; a bare "8" (as in "8 saal") does not.
 * @example
 * clockTimesIn('school bus 7:15 pe'); // ['07:15']
 * clockTimesIn('shaam 6 baje, beta 8 saal ka'); // ['18:00']
 */
export function clockTimesIn(text: string): string[] {
  const folded = foldForMatch(text);
  return [...folded.matchAll(CLOCK)].flatMap((match) => {
    const [, hourText = '', separator, minuteText, suffix] = match;
    const written = separator === ':' || (suffix !== undefined && TIME_SUFFIX.test(suffix));
    if (!written && !folded.slice(0, match.index).endsWith('at ')) return [];
    const hour = hour24(Number(hourText), suffix, folded);
    const minutes = Number(minuteText ?? 0);
    return hour > 23 || minutes > 59 ? [] : [clockOf(hour * MINUTES_PER_HOUR + minutes)];
  });
}

/** Age band for an age in years. */
function bandOfAge(years: number): AgeBand {
  return AGE_BAND_UPPER.find(([upper]) => years <= upper)?.[1] ?? '61-plus';
}

/**
 * The age band a phrase states ("8 saal", "3 years", "6 mahine").
 * @example
 * ageBandIn('Beta 8 saal ka'); // '6-10'
 */
export function ageBandIn(text: string): AgeBand | undefined {
  const folded = foldForMatch(text);
  const years = YEAR_UNITS.exec(folded)?.[1];
  if (years !== undefined) return bandOfAge(Number(years));
  const months = MONTH_UNITS.exec(folded)?.[1];
  return months === undefined ? undefined : bandOfAge(Math.floor(Number(months) / MONTHS_PER_YEAR));
}

/** Minutes an outing lasts when the phrase says "20 minute" or "1 ghanta", within the contract's bounds. */
export function durationIn(text: string): number | undefined {
  const match = DURATION_UNITS.exec(foldForMatch(text));
  if (match === null) return undefined;
  const minutes = Math.round(
    Number(match[1]) * (/^(?:ghant|hour|hr|घंट)/.test(match[2] ?? '') ? MINUTES_PER_HOUR : 1),
  );
  return Math.min(MAX_DURATION_MIN, Math.max(MIN_DURATION_MIN, minutes));
}

/** One-way kilometres the phrase says ("2 km"), within the contract's bound. */
export function distanceIn(text: string): number | undefined {
  const km = DISTANCE_UNITS.exec(foldForMatch(text))?.[1];
  return km === undefined ? undefined : Math.min(MAX_DISTANCE_KM, Number(km));
}

/** The budget band a phrase states, by words or by a rupee amount next to a budget word. */
export function budgetIn(text: string): Budget | undefined {
  const folded = foldForMatch(text);
  const byWord = lookup(BUDGET_WORDS, folded);
  if (byWord !== undefined || !BUDGET_CONTEXT.test(folded)) return byWord;
  const amount = RUPEE_AMOUNT.exec(folded);
  const rupees = Number((amount?.[1] ?? amount?.[2] ?? '').replaceAll(',', ''));
  if (!Number.isFinite(rupees) || rupees <= 0) return undefined;
  return BUDGET_STEPS.find(([upper]) => rupees <= upper)?.[1] ?? 'any';
}
