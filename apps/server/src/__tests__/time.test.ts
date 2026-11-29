/**
 * Tests for time.ts: local dates per zone and zone recognition.
 */
import { describe, expect, it } from 'vitest';
import { isTimeZone, localDate } from '../time.js';

describe('local dates', () => {
  it('formats dates per zone and recognises zones', () => {
    const at = Date.UTC(2026, 10, 18, 18, 42);
    expect([localDate(at, 'Asia/Kolkata'), localDate(at, 'America/Los_Angeles')]).toEqual([
      '2026-11-19',
      '2026-11-18',
    ]);
    expect([isTimeZone('Asia/Kolkata'), isTimeZone('Mars/Olympus')]).toEqual([true, false]);
  });
});
