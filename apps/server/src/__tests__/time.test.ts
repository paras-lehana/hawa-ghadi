/**
 * Tests for time.ts: zone recognition (dates per zone are core's localDate, tested in core).
 */
import { describe, expect, it } from 'vitest';
import { isTimeZone } from '../time.js';

describe('time zones', () => {
  it('recognises a known zone and refuses an unknown one', () => {
    expect([isTimeZone('Asia/Kolkata'), isTimeZone('Mars/Olympus')]).toEqual([true, false]);
  });
});
