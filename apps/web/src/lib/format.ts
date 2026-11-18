/**
 * The display formats the web needs that core does not own.
 *
 * Responsibility: today's local date (core is pure and takes `today` as input), the reader's clock
 * time, two-digit parts, and a latency in seconds for provenance badges. Boundary: display only;
 * every plan number is formatted where it is rendered from core's values, never recomputed here,
 * and minutes-to-HH:MM is core's `clockOf`.
 */
import { clockOf } from '@hawa-ghadi/core';
import { MINUTES_PER_HOUR } from '@hawa-ghadi/core/schemas';

/** Provenance badges show one decimal of a second ("3.2 s"). */
const SECONDS = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const MS_PER_SECOND = 1000;
const TWO_DIGITS = 2;

/**
 * A whole number as at least two digits, for dates and clock times.
 * @example
 * twoDigits(7); // '07'
 */
export function twoDigits(n: number): string {
  return String(n).padStart(TWO_DIGITS, '0');
}

/**
 * A Date's calendar day in the reader's own time zone, as YYYY-MM-DD.
 * @example
 * toIsoDay(new Date(2026, 10, 19, 23, 30)); // '2026-11-19'
 */
export function toIsoDay(date: Date): string {
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

/**
 * A Date's clock time in the reader's own time zone, as HH:MM.
 * @example
 * clockTime(new Date(2026, 10, 19, 7, 5)); // '07:05'
 */
export function clockTime(date: Date): string {
  return clockOf(date.getHours() * MINUTES_PER_HOUR + date.getMinutes());
}

/**
 * Today in the reader's time zone — the `today` every plan and AI request is built for.
 * @example
 * browserToday(); // '2026-11-19' on 19 November
 */
export function browserToday(): string {
  return toIsoDay(new Date());
}

/**
 * Milliseconds as seconds with one decimal.
 * @example
 * formatSeconds(3240); // '3.2 s'
 */
export function formatSeconds(ms: number): string {
  return `${SECONDS.format(ms / MS_PER_SECOND)} s`;
}
