/**
 * Tests for the low-mid-high arithmetic (range.ts).
 *
 * Responsibility: pin the arithmetic every ledger number goes through. Boundary: pure functions on small inputs the test owns.
 */
import { describe, expect, it } from 'vitest';
import { pointRange, rangeOf, roundRange, savingRange, scaleRange, sumRanges } from '../range.js';

const r = (low: number, mid: number, high: number) => ({ low, mid, high });

describe('range arithmetic', () => {
  it('evaluates a function at the three picks and sorts the result', () => {
    expect(rangeOf((pick) => ({ low: 4, mid: 2, high: 1 })[pick])).toEqual(r(1, 2, 4));
  });
  it('sums scenario by scenario, and an empty sum is zero', () => {
    expect(sumRanges([r(1, 2, 3), r(1, 1, 1)])).toEqual(r(2, 3, 4));
    expect(sumRanges([])).toEqual(pointRange(0));
  });
  it('scales a day to a week and keeps the order when the factor is negative', () => {
    expect(scaleRange(r(1, 2, 3), 7)).toEqual(r(7, 14, 21));
    expect(scaleRange(r(1, 2, 3), -1)).toEqual(r(-3, -2, -1));
  });
  it('subtracts after from before and goes negative where the change costs more', () => {
    expect(savingRange(r(5, 6, 8), r(2, 3, 4))).toEqual(r(3, 3, 4));
    expect(savingRange(r(1, 1, 1), r(2, 2, 2))).toEqual(pointRange(-1));
  });
  it('rounds every end and a point range has no spread', () => {
    expect(roundRange(r(1.26, 2.5, 3.74), 1)).toEqual(r(1.3, 2.5, 3.7));
    expect(pointRange(4)).toEqual(r(4, 4, 4));
  });
});
