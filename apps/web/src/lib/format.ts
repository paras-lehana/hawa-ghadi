/**
 * The display formats core does not own: India's day and clock time now (core is pure and takes
 * `today` as input) and a latency in seconds for the provenance badge.
 *
 * Every place the plan covers is in India, so "today" and "now" are India's wherever the reader is:
 * the forecast's hours, the outings' clock times and the server's date checks all use them, and a
 * reader abroad (or a device clock set to UTC) plans the same day as the family's place.
 */
import { INDIA_TIME_ZONE, type ZonedParts, zonedParts } from '@hawa-ghadi/core';

/** Provenance badges show one decimal of a second ("3.2 s"). */
const SECONDS_FORMAT = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const MS_PER_SECOND = 1000;

/**
 * India's calendar date and clock time at an instant (now by default).
 * @example
 * indiaNow(new Date(Date.UTC(2026, 10, 18, 18, 42))); // { date: '2026-11-19', clock: '00:12' }
 */
export function indiaNow(at: Date = new Date()): ZonedParts {
  return zonedParts(at.getTime(), INDIA_TIME_ZONE);
}

/**
 * Today in India — the `today` every plan and AI request is built for.
 * @example
 * indiaToday(); // '2026-11-19' on 19 November in India
 */
export function indiaToday(): string {
  return indiaNow().date;
}

/**
 * Milliseconds as seconds with one decimal.
 * @example
 * formatSeconds(3240); // '3.2 s'
 */
export function formatSeconds(ms: number): string {
  return `${SECONDS_FORMAT.format(ms / MS_PER_SECOND)} s`;
}
