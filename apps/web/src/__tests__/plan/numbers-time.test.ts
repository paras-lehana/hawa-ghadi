/**
 * Responsibility: the plan's number words and clock helpers read the way a family expects, table
 * driven. Boundary: pure functions only; no engine or DOM.
 */
import { describe, expect, it } from 'vitest';
import { hourRuns } from '../../lib/plan/indoor-view';
import { ledgerLines } from '../../lib/plan/ledger-lines';
import {
  formatAmount,
  formatCigarettes,
  formatRupees,
  formatShare,
  ledgerWords,
  midWithRange,
  negateRange,
  rangeSpan,
  weeklyLedgerWords,
} from '../../lib/plan/numbers';
import { formatShortDate, hourStart, planDayDate, spanWords } from '../../lib/plan/time';

const RANGE = { low: 95, mid: 120, high: 150 };

describe('number words', () => {
  it.each([
    [1234.5, '1,235'],
    [100, '100'],
    [9.96, '10'],
    [3.14159, '3.1'],
    [0.0456, '0.05'],
    [-45.4, '-45'],
  ])('formats %s as %s', (value, expected) => {
    expect(formatAmount(value)).toBe(expected);
  });

  it('shows a range with its middle and collapses equal ends', () => {
    expect(rangeSpan(RANGE)).toBe('95–150');
    expect(midWithRange(RANGE, 'µg')).toBe('120 µg (95–150)');
    expect(midWithRange({ low: 5, mid: 5, high: 5 }, 'g')).toBe('5 g');
  });

  it('says "adds" for a ledger that makes things worse, with the range flipped', () => {
    expect(ledgerWords({ low: 8, mid: 12, high: 16 }, 'g', 'saves')).toBe('saves 12 g (8–16)');
    expect(ledgerWords({ low: -4, mid: -3, high: -1 }, 'kg', 'saves')).toBe('adds 3 kg (1–4)');
    expect(negateRange({ low: -4, mid: -3, high: -1 })).toEqual({ low: 1, mid: 3, high: 4 });
  });

  it('says "no change" for a zero ledger and keeps the weekly words for any other', () => {
    expect(weeklyLedgerWords({ low: 0, mid: 0, high: 0 }, 'kg', 'saves')).toBe('no change');
    expect(weeklyLedgerWords({ low: 8, mid: 12, high: 16 }, 'g', 'saves')).toBe(
      'saves 12 g (8–16) a week',
    );
    expect(weeklyLedgerWords({ low: -4, mid: -3, high: -1 }, 'kg', 'saves')).toBe(
      'adds 3 kg (1–4) a week',
    );
  });

  it('words a free swap as "no change" and "no extra running cost", never "saves 0" or "₹0"', () => {
    const zero = { low: 0, mid: 0, high: 0 };
    const free = {
      breatheLessUgPerWeek: RANGE,
      emitLessPm25GPerWeek: zero,
      emitLessCo2KgPerWeek: zero,
    };
    expect(ledgerLines(free, { inrPerWeek: 0, unpriced: 0 }).map((line) => line.words)).toEqual([
      'keeps out 120 µg (95–150) a week',
      'no change',
      'no change',
      'no extra running cost',
    ]);
    expect(ledgerLines(free, { inrPerWeek: 0, unpriced: 2 }).at(-1)?.words).toBe(
      'no extra running cost (2 with no known price are not counted)',
    );
    expect(ledgerLines(free, { inrPerWeek: 23, unpriced: 0 }).at(-1)?.words).toBe(
      'costs ₹23 more a week',
    );
    expect(ledgerLines(free, { inrPerWeek: -105, unpriced: 0 }).at(-1)?.words).toBe(
      'saves ₹105 a week',
    );
  });

  it.each([
    [formatShare(37.6), '38%'],
    [formatCigarettes(1.34), '1.3'],
    [formatCigarettes(0.02), 'under 0.1'],
    [formatRupees(12500), '₹12,500'],
    [formatRupees(-80), '−₹80'],
  ])('reads %s as %s', (actual, expected) => {
    expect(actual).toBe(expected);
  });
});

describe('plan time words', () => {
  it('names the planned days and their dates across a month end', () => {
    expect(planDayDate('2026-11-30', 'today')).toBe('2026-11-30');
    expect(planDayDate('2026-11-30', 'tomorrow')).toBe('2026-12-01');
    expect(formatShortDate('2026-11-19')).toBe('Thu, 19 Nov');
  });

  it('writes hours and windows as clock text', () => {
    expect(hourStart(7)).toBe('07:00');
    expect(spanWords({ start: '14:00', end: '16:00' })).toBe('14:00–16:00');
  });

  it.each([
    [
      ['22:00', '23:00', '00:00', '01:00'],
      ['00:00–02:00', '22:00–24:00'],
    ],
    [
      ['09:00', '10:00', '13:00'],
      ['09:00–11:00', '13:00–14:00'],
    ],
    [['03:00', '03:00'], ['03:00–04:00']],
    [[], []],
  ])('merges purifier hours %j into runs', (starts, expected) => {
    expect(hourRuns(starts)).toEqual(expected);
  });
});
