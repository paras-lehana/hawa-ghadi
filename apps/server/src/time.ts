/**
 * Local calendar dates — the one place the server turns an instant into a date in a time zone.
 *
 * Responsibility: YYYY-MM-DD for an epoch reading in an IANA zone (the free tier's Pacific
 * quota day, India's today, a forecast's local day). Boundary: pure apart from a formatter cache;
 * stepping a date by whole days is core's `addDaysIso`.
 */

/** Durations in milliseconds, so cache lifetimes and limits read as minutes. */
export const SECOND_MS = 1_000;
export const MINUTE_MS = 60 * SECOND_MS;

/** India Standard Time: the product's home zone and the clock of the typical-day fallback. */
export const INDIA_TIME_ZONE = 'Asia/Kolkata';

// An Intl formatter is slow to build, so each zone gets one for the process.
const formatters = new Map<string, Intl.DateTimeFormat>();

/**
 * The date an instant falls on in `timeZone`; throws RangeError for an unknown zone.
 * @example
 * localDate(Date.UTC(2026, 10, 18, 18, 42), 'Asia/Kolkata'); // '2026-11-19'
 */
export function localDate(epochMs: number, timeZone: string): string {
  const options = { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' } as const;
  const format = formatters.get(timeZone) ?? new Intl.DateTimeFormat('en-CA', options);
  formatters.set(timeZone, format);
  return format.format(epochMs);
}

/**
 * True when `timeZone` is an IANA zone this runtime knows.
 * @example
 * isTimeZone('Mars/Olympus'); // false
 */
export function isTimeZone(timeZone: string): boolean {
  try {
    localDate(0, timeZone);
    return true;
  } catch {
    return false;
  }
}
