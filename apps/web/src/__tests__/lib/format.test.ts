/**
 * Responsibility: the web's display formats — two-digit parts, the reader's calendar day and
 * clock time (local, not UTC), and latency in seconds.
 * Boundary: pure functions with a pinned Date; the reader's own time zone is what they must follow.
 */
import { describe, expect, it } from 'vitest';
import { browserToday, clockTime, formatSeconds, toIsoDay, twoDigits } from '../../lib/format';

/** 19 Nov 2026, 07:05 local time, built from parts so the zone of the test machine never matters. */
const MORNING = new Date(2026, 10, 19, 7, 5);
/** 31 Dec 2026, 23:59 local time: the day must not roll over to the next UTC date. */
const LAST_MINUTE = new Date(2026, 11, 31, 23, 59);

describe('format', () => {
  it.each([
    [0, '00'],
    [7, '07'],
    [12, '12'],
  ])('twoDigits(%i) is %s', (n, expected) => {
    expect(twoDigits(n)).toBe(expected);
  });

  it.each([
    [MORNING, '2026-11-19', '07:05'],
    [LAST_MINUTE, '2026-12-31', '23:59'],
  ])('reads the local day and clock time of %s', (date, day, time) => {
    expect(toIsoDay(date)).toBe(day);
    expect(clockTime(date)).toBe(time);
  });

  it('gives today as a plan date', () => {
    expect(browserToday()).toBe(toIsoDay(new Date()));
  });

  it.each([
    [3240, '3.2 s'],
    [900, '0.9 s'],
    [12_000, '12 s'],
  ])('formatSeconds(%i) is %s', (ms, expected) => {
    expect(formatSeconds(ms)).toBe(expected);
  });
});
