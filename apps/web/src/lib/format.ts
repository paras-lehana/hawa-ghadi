/**
 * The display formats core does not own: the reader's local day and clock time (core is pure and
 * takes `today` as input) and a latency in seconds for the provenance badge.
 */
import { clockOf, twoDigits } from '@hawa-ghadi/core';
import { MINUTES_PER_HOUR } from '@hawa-ghadi/core/schemas';

/** Provenance badges show one decimal of a second ("3.2 s"). */
const SECONDS_FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const MS_PER_SECOND = 1000;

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
  return `${SECONDS_FORMAT.format(ms / MS_PER_SECOND)} s`;
}
