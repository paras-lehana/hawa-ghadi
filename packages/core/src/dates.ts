/**
 * Calendar-date arithmetic and hour stamps, without a clock.
 *
 * Responsibility: the two date helpers the typical-day series and the plan share: "the date n
 * days after" a YYYY-MM-DD string, and the local hour stamp (2026-11-19T07:00) Open-Meteo uses.
 * Boundary: pure; "today" is always passed in, core never reads a clock. UTC arithmetic on a
 * date-only string has no daylight-saving edge, and India has none anyway.
 */

/** Hours in a planned day: the plan is hour by hour, today then tomorrow. */
export const HOURS_PER_DAY = 24;
const MS_PER_DAY = 86_400_000;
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
 * The date `days` after (or before, if negative) a YYYY-MM-DD date.
 * @example
 * addDaysIso('2026-11-30', 1); // '2026-12-01'
 */
export function addDaysIso(isoDate: string, days: number): string {
  const moved = new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * MS_PER_DAY);
  return moved.toISOString().slice(0, 10);
}

/**
 * The local hour stamp for a date and hour of day.
 * @example
 * hourStamp('2026-11-19', 7); // '2026-11-19T07:00'
 */
export function hourStamp(isoDate: string, hour: number): string {
  return `${isoDate}T${twoDigits(hour)}:00`;
}

/**
 * `HH:MM` for minutes since local midnight (the inverse of `minutesOfDay`).
 * @example
 * clockOf(450); // '07:30'
 */
export function clockOf(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return `${twoDigits(hours)}:${twoDigits(minutes % 60)}`;
}
