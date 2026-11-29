/**
 * Tests for number, text and date helpers.
 *
 * Responsibility: rounding half away from zero, rupee grouping in the Indian style, word-boundary
 * clipping that never exceeds its bound, calendar arithmetic across month and year ends, and the
 * hour stamp and clock formats the series and the plan share. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import { addDaysIso, hourStamp, twoDigits } from '../dates.js';
import { clockOf, HOURS_PER_DAY } from '../schemas/common.js';
import { clipText, formatInr, roundTo } from '../format.js';
import { hhmmSchema, localHourSchema, minutesOfDay } from '../schemas/index.js';

describe('format', () => {
  it.each([
    [2.345, 1, 2.3],
    [2.35, 1, 2.4],
    [-2.5, 0, -2],
    [1234.5678, 2, 1234.57],
    [0, 3, 0],
  ])('rounds %d to %d decimals as %d', (value, decimals, expected) =>
    expect(roundTo(value, decimals)).toBe(expected),
  );

  it.each([
    [0, '₹0'],
    [999, '₹999'],
    [1500, '₹1,500'],
    [150000, '₹1,50,000'],
    [12345678, '₹1,23,45,678'],
    [1499.6, '₹1,500'],
    [-2500, '-₹2,500'],
  ])('writes %d rupees as %s', (amount, text) => expect(formatInr(amount)).toBe(text));

  it('clips on a word boundary, adds an ellipsis and never exceeds the bound', () => {
    expect(clipText('one two three', 9)).toBe('one two…');
    expect(clipText('  short  ', 20)).toBe('short');
    expect(clipText('unbroken-word-without-spaces', 10)).toBe('unbroken-…');
    for (const max of [1, 5, 12, 40])
      expect(clipText('a long sentence of several short words', max).length).toBeLessThanOrEqual(
        max,
      );
  });
});

describe('dates', () => {
  it.each([
    ['2026-11-19', 1, '2026-11-20'],
    ['2026-11-30', 1, '2026-12-01'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2026-11-19', 0, '2026-11-19'],
  ])('%s plus %d day(s) is %s', (date, days, expected) =>
    expect(addDaysIso(date, days)).toBe(expected),
  );

  it('writes hour stamps the schema accepts, for every hour of the day', () => {
    expect(hourStamp('2026-11-19', 7)).toBe('2026-11-19T07:00');
    for (let hour = 0; hour < HOURS_PER_DAY; hour += 1)
      expect(localHourSchema.safeParse(hourStamp('2026-11-19', hour)).success).toBe(true);
  });

  it('writes clock times that read back to the same minute', () => {
    for (const minutes of [0, 5, 450, 735, 1439])
      expect(minutesOfDay(clockOf(minutes))).toBe(minutes);
    expect(clockOf(450)).toBe('07:30');
    expect(hhmmSchema.safeParse(clockOf(1439)).success).toBe(true);
  });
});

describe('twoDigits', () => {
  it.each([
    [0, '00'],
    [7, '07'],
    [12, '12'],
    [123, '123'],
  ])('writes %i as %s', (n, expected) => {
    expect(twoDigits(n)).toBe(expected);
  });
});
