/**
 * Duration units, and whether a time zone name is one this runtime knows. Turning an instant into
 * a date in a zone is core's `localDate` (shared with the web), stepping a date by whole days is
 * core's `addDaysIso`.
 */
import { localDate } from '@hawa-ghadi/core';

/** Durations in milliseconds, so cache lifetimes and limits read as minutes. */
export const SECOND_MS = 1_000;
export const MINUTE_MS = 60 * SECOND_MS;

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
