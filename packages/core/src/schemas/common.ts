/**
 * Shared schema primitives: ids, clock times, dates, text lines, ranges and user-typed text.
 *
 * Responsibility: the small zod building blocks every contract reuses, so a time or a
 * free-text field is validated and cleaned the same way in the household, the plan and the
 * model outputs. Boundary: primitives only; contracts live in the neighbouring files.
 */
import { z } from 'zod';
import { twoDigits } from '../dates.js';
import { redactPii } from '../privacy/redact.js';
import { sanitizeUserText } from '../security/sanitize.js';
import { MAX_ID_CHARS, MAX_LABEL_CHARS, MAX_LINE_CHARS, MAX_TRACE_REFS } from './limits.js';

/** An opaque, length-bounded id. */
export const idSchema = z.string().trim().min(1).max(MAX_ID_CHARS);

/** A calendar date (YYYY-MM-DD); the browser or server passes "today" in, core never reads a clock. */
export const isoDateSchema = z.string().regex(/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/, {
  error: 'Use the YYYY-MM-DD date format.',
});

/** 24-hour clock time, 00:00–23:59. */
export const hhmmSchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, { error: 'Use the HH:MM 24-hour format.' });

/** Hours, minutes and minutes per day: the clock arithmetic every schema refinement and engine shares. */
export const HOURS_PER_DAY = 24;
export const MINUTES_PER_HOUR = 60;
export const MINUTES_PER_DAY = HOURS_PER_DAY * MINUTES_PER_HOUR;

/**
 * Minutes since local midnight for a valid HH:MM string; the single clock helper, so the schemas,
 * the engines and the web never each keep their own copy.
 * @example
 * minutesOfDay('07:30'); // 450
 */
export function minutesOfDay(hhmm: string): number {
  const [hours = '0', minutes = '0'] = hhmm.split(':');
  return Number(hours) * MINUTES_PER_HOUR + Number(minutes);
}

/**
 * `HH:MM` for minutes since local midnight (the inverse of `minutesOfDay`).
 * @example
 * clockOf(450); // '07:30'
 */
export function clockOf(minutes: number): string {
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  return `${twoDigits(hours)}:${twoDigits(minutes % MINUTES_PER_HOUR)}`;
}

/** A local hour stamp as Open-Meteo returns it with a timezone: 2026-11-19T07:00. */
export const localHourSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):00$/);

/** Which of the two planned days. */
export const PLAN_DAYS = ['today', 'tomorrow'] as const;
export type PlanDay = (typeof PLAN_DAYS)[number];
export const planDaySchema = z.enum(PLAN_DAYS);

/** The position fields every place shape shares: a two-letter country code and WGS84 coordinates. */
export const placePositionFields = {
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
};

/** A short title: a person, a routine, a swap. */
export const labelSchema = z.string().trim().min(1).max(MAX_LABEL_CHARS);

/** One line of plan text. */
export const lineSchema = z.string().trim().min(1).max(MAX_LINE_CHARS);

/** Trace ids attached to any plan item so the UI can show "Why this?". */
export const traceIdsSchema = z.array(idSchema).max(MAX_TRACE_REFS);

/** A whole count of people, households or items. */
export const countSchema = z.number().int().min(0);

/** A 0–1 share. */
export const shareSchema = z.number().min(0).max(1);

/**
 * A low–mid–high estimate. Every impact number in the product is a range, because the
 * factors behind it (breathing rates, infiltration, emission factors) are ranges.
 */
export const rangeSchema = z
  .strictObject({ low: z.number(), mid: z.number(), high: z.number() })
  .refine((r) => r.low <= r.mid && r.mid <= r.high, {
    error: 'A range must be ordered low ≤ mid ≤ high.',
  });

export type Range = z.infer<typeof rangeSchema>;

/** Evidence grade of a sourced factor: A official or peer-reviewed · B institutional · C secondary · D assumption. */
export const GRADES = ['A', 'B', 'C', 'D'] as const;
export type Grade = (typeof GRADES)[number];
export const gradeSchema = z.enum(GRADES);

/** Languages the app writes in; the reader also understands Hinglish typed in Latin script. */
export const LANGUAGES = ['en', 'hi'] as const;
export type Language = (typeof LANGUAGES)[number];
export const languageSchema = z.enum(LANGUAGES);

/**
 * The text a short user-typed field may carry onwards. Hidden and reordering characters go
 * first, so a zero-width space cannot split a phone number past the redactor; the cap runs
 * once more because a placeholder can be longer than what it replaced.
 */
function cleanFieldText(text: string, maxChars: number): string {
  // A fixed chain of linear regex passes over a short field, so the form's parse
  // on every keystroke stays in microseconds.
  return sanitizeUserText(redactPii(sanitizeUserText(text, maxChars)).text, maxChars);
}

/**
 * A short free-text field the user types (a person's label, a place name). The value
 * leaves the schema sanitised and PII-redacted, so every consumer (plan, prompts, cache keys,
 * share links) sees clean text. Emptiness is checked after cleaning.
 * @example
 * userTextFieldSchema(60).parse(' Dwarka\u{202E} 9876543210 '); // 'Dwarka [PHONE]'
 * userTextFieldSchema(60).safeParse('\u{200B}').success; // false
 */
export function userTextFieldSchema(maxChars: number): z.ZodString {
  // `.overwrite` (not `.transform`) keeps a plain ZodString, so `.partial()` still works and the
  // JSON Schema handed to the model keeps its type and length bounds.
  return z
    .string()
    .trim()
    .max(maxChars)
    .overwrite((text) => cleanFieldText(text, maxChars))
    .min(1);
}
