/**
 * Calendar-date arithmetic and hour stamps, without a clock.
 *
 * Responsibility: the date helpers the typical-day series and the plan share: "the date n days
 * after" a YYYY-MM-DD string, the local hour stamp (2026-11-19T07:00) Open-Meteo uses, the
 * two-digit padding both need, and the date and clock time an instant shows in a time zone. Every
 * place the plan covers is in India, so its "today" and its clock are India's wherever the reader
 * is; the server and the web both take them from here. Clock times of day live with the schemas'
 * clock arithmetic in schemas/common.ts. Boundary: pure; an instant is always passed in, core
 * never reads a clock. UTC arithmetic on a date-only string has no daylight-saving edge, and India
 * has none anyway.
 */

const MS_PER_DAY = 86_400_000;
const TWO_DIGITS = 2;

/** India Standard Time: the zone of every place the plan covers, its forecast stamps and its clock times. */
export const INDIA_TIME_ZONE = 'Asia/Kolkata';

/** The calendar date (YYYY-MM-DD) and the 24-hour clock time (HH:MM) an instant shows somewhere. */
export interface ZonedParts {
  readonly date: string;
  readonly clock: string;
}

// An Intl formatter is slow to build, so each zone gets one for the life of the process or page.
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone);
  if (known !== undefined) return known;
  const made = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  formatters.set(timeZone, made);
  return made;
}

/**
 * The date and clock time an instant shows in `timeZone`; throws RangeError for an unknown zone.
 * @example
 * zonedParts(Date.UTC(2026, 10, 18, 18, 42), INDIA_TIME_ZONE); // { date: '2026-11-19', clock: '00:12' }
 */
export function zonedParts(epochMs: number, timeZone: string): ZonedParts {
  const parts = new Map(
    formatterFor(timeZone)
      .formatToParts(epochMs)
      .map((part) => [part.type, part.value]),
  );
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.get(type) ?? '';
  return {
    date: `${part('year')}-${part('month')}-${part('day')}`,
    clock: `${part('hour')}:${part('minute')}`,
  };
}

/**
 * The date an instant falls on in `timeZone`; throws RangeError for an unknown zone.
 * @example
 * localDate(Date.UTC(2026, 10, 18, 18, 42), 'Asia/Kolkata'); // '2026-11-19'
 */
export function localDate(epochMs: number, timeZone: string): string {
  return zonedParts(epochMs, timeZone).date;
}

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
