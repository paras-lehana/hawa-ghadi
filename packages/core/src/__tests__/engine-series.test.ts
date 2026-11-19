/**
 * Tests for the planning-hours engine (series.ts).
 *
 * Responsibility: pin where the 48 hours start, how gaps are filled and when a series is refused. Boundary: series are synthetic and shaped by a function; nothing is read from the forecast service.
 */
import { describe, expect, it } from 'vitest';
import { toPlanHours } from '../engine/series.js';
import { airOf, flatAir, must, TODAY } from './helpers.js';

describe('toPlanHours', () => {
  it('takes 48 hours from today midnight and yesterday as the lead', () => {
    const planned = must(toPlanHours(flatAir(80, { lead: 24, count: 48 }), TODAY));
    expect(planned.hours).toHaveLength(48);
    expect(planned.lead).toHaveLength(24);
    expect(planned.hours[0]?.t).toBe(`${TODAY}T00:00`);
  });
  it('has no lead when the series starts today and plans fewer hours when it ends early', () => {
    const planned = must(toPlanHours(flatAir(80, { count: 40 }), TODAY));
    expect(planned.lead).toHaveLength(0);
    expect(planned.hours).toHaveLength(40);
  });
  it.each([{ missing: [5] }, { missing: [5, 6] }, { missing: [5, 6, 7] }])(
    'interpolates the gap $missing linearly',
    ({ missing }) => {
      const [first = 0, last = 0] = [Math.min(...missing), Math.max(...missing)];
      const known = (i: number): number => (i < first ? 10 : 50);
      const planned = must(
        toPlanHours(airOf({ pm25: (i) => (missing.includes(i) ? null : known(i)) }), TODAY),
      );
      for (const index of missing) {
        const share = (index - (first - 1)) / (last + 1 - (first - 1));
        expect(planned.hours[index]?.pm25).toBeCloseTo(10 + 40 * share, 9);
      }
    },
  );
  it('takes the nearest value across a gap longer than three hours', () => {
    const air = airOf({ pm25: (i) => (i >= 5 && i <= 9 ? null : i < 5 ? 10 : 90) });
    const planned = must(toPlanHours(air, TODAY));
    expect(planned.hours.slice(5, 10).map((entry) => entry.pm25)).toEqual([10, 10, 10, 90, 90]);
  });
  it('fills a leading and a trailing gap from the nearest known hour', () => {
    const planned = must(toPlanHours(airOf({ pm25: (i) => (i < 2 || i > 45 ? null : 70) }), TODAY));
    expect([planned.hours[0]?.pm25, planned.hours[47]?.pm25]).toEqual([70, 70]);
  });
  it('refuses fewer than 24 usable PM2.5 hours today and tomorrow', () => {
    const result = toPlanHours(airOf({ pm25: (i) => (i < 20 ? 50 : null) }), TODAY);
    expect(result.ok).toBe(false);
    expect(!result.ok && result.error.code).toBe('VALIDATION_FAILED');
  });
  it('refuses a series that does not reach today midnight', () => {
    const result = toPlanHours(flatAir(80), '2026-12-25');
    expect(!result.ok && result.error.internalHint).toContain('midnight');
  });
});
