/**
 * The display formats: India's calendar day and clock time at a pinned instant, whatever zone the
 * test machine or the reader is in, and a latency in seconds.
 */
import { describe, expect, it } from 'vitest';
import { formatSeconds, indiaNow, indiaToday } from '../../lib/format';

/** 18 Nov 2026, 18:42 UTC is already 19 Nov, 00:12 in India: the day turns over at 18:30 UTC. */
const PAST_MIDNIGHT_IN_INDIA = new Date(Date.UTC(2026, 10, 18, 18, 42));
/** 31 Dec 2026, 18:29 UTC is 23:59 in India: still the old year there. */
const LAST_MINUTE_IN_INDIA = new Date(Date.UTC(2026, 11, 31, 18, 29));

describe('format', () => {
  it.each([
    [PAST_MIDNIGHT_IN_INDIA, '2026-11-19', '00:12'],
    [LAST_MINUTE_IN_INDIA, '2026-12-31', '23:59'],
  ])("reads India's day and clock time at %s", (at, date, clock) => {
    expect(indiaNow(at)).toEqual({ date, clock });
  });

  it("gives India's today as the plan date", () => {
    expect(indiaToday()).toBe(indiaNow().date);
  });

  it.each([
    [3240, '3.2 s'],
    [900, '0.9 s'],
    [12_000, '12 s'],
  ])('formatSeconds(%i) is %s', (ms, expected) => {
    expect(formatSeconds(ms)).toBe(expected);
  });
});
