/**
 * Tests for the emissions engine (emissions.ts) and the trace log (trace.ts).
 *
 * Responsibility: pin street PM2.5 and CO2 per trip by mode and basis, trip minutes and fares, and the bounded "Why this?" collector. Boundary: expected values follow the mode table row by row.
 */
import { describe, expect, it } from 'vitest';
import {
  FLEET_MEAN_MASS_T,
  MODE_EMISSION,
  ROAD_DUST_G_PER_VKM,
} from '../domain/emissions/modes.js';
import { travelMinutes, tripEmission, tripFareInr } from '../engine/emissions.js';
import { createTrace } from '../engine/trace.js';
import { TRAVEL_MODES } from '../schemas/household.js';

const share = (mode: (typeof TRAVEL_MODES)[number], people: number): number => {
  const { basis, occupancy } = MODE_EMISSION[mode];
  return basis === 'none' ? 0 : basis === 'vehicle' ? 1 : people / occupancy;
};

describe('tripEmission', () => {
  it.each(TRAVEL_MODES)(
    '%s: exhaust, wear and road dust scaled by mass, times its basis share',
    (mode) => {
      const f = MODE_EMISSION[mode];
      const perKm =
        f.exhaustG.mid + f.tyreBrakeG + (ROAD_DUST_G_PER_VKM.mid * f.massT) / FLEET_MEAN_MASS_T;
      const trip = tripEmission(mode, 10, 3);
      expect(trip.pm25G.mid).toBeCloseTo(10 * perKm * share(mode, 3), 9);
      expect(trip.co2Kg.mid).toBeCloseTo((10 * f.co2G.mid * share(mode, 3)) / 1000, 9);
      expect(trip.pm25G.low).toBeLessThanOrEqual(trip.pm25G.high);
    },
  );
  it('charges a private vehicle the whole trip however many ride, and a shared one per passenger', () => {
    expect(tripEmission('car-windows-open', 10, 1)).toEqual(
      tripEmission('car-windows-open', 10, 4),
    );
    expect(tripEmission('auto', 10, 3).pm25G.mid).toBeGreaterThan(
      tripEmission('auto', 10, 1).pm25G.mid,
    );
  });
});

describe('travelMinutes and tripFareInr', () => {
  it.each(TRAVEL_MODES)('%s: ride at the measured speed plus the walk and wait', (mode) => {
    const { speedKmh, accessMin } = MODE_EMISSION[mode];
    expect(travelMinutes(mode, 12)).toBeCloseTo((12 / speedKmh) * 60 + accessMin, 9);
  });
  it.each(TRAVEL_MODES)('%s: the fare follows its table row', (mode) => {
    const { fare } = MODE_EMISSION[mode];
    const expected =
      fare === null
        ? null
        : Math.min(
            fare.max ?? Number.POSITIVE_INFINITY,
            fare.base + Math.max(0, 30 - fare.baseKm) * fare.perKm,
          ) * (fare.perPerson === true ? 3 : 1);
    expect(tripFareInr(mode, 30, 3)).toBe(expected);
  });
});

describe('createTrace', () => {
  const entry = (
    id: string,
    over: Partial<Parameters<ReturnType<typeof createTrace>['add']>[0]> = {},
  ) => ({
    id,
    rule: 'rule',
    inputs: [],
    formula: 'f',
    sourceIds: [],
    grade: 'B' as const,
    ...over,
  });
  it('returns the id, keeps order and ignores a repeated id', () => {
    const trace = createTrace();
    expect(trace.add(entry('a'))).toBe('a');
    trace.add(entry('b'));
    trace.add(entry('a', { rule: 'other' }));
    expect(trace.entries().map((item) => item.id)).toEqual(['a', 'b']);
    expect(trace.entries()[0]?.rule).toBe('rule');
  });
  it('clips text and lists to the contract and stops at 120 entries', () => {
    const trace = createTrace();
    const many = Array.from({ length: 20 }, (_unused, index) => ({
      label: 'l'.repeat(200),
      value: 'v'.repeat(900) + index,
    }));
    trace.add(
      entry('long', {
        rule: 'r'.repeat(900),
        inputs: many,
        formula: 'f'.repeat(900),
        sourceIds: Array.from({ length: 9 }, (_unused, index) => `s${index}`),
      }),
    );
    const [stored] = trace.entries();
    expect(stored?.rule.length).toBeLessThanOrEqual(400);
    expect(stored?.inputs).toHaveLength(12);
    expect(stored?.inputs[0]?.label.length).toBeLessThanOrEqual(80);
    expect(stored?.sourceIds).toHaveLength(6);
    for (let index = 0; index < 150; index += 1) trace.add(entry(`e${index}`));
    expect(trace.entries()).toHaveLength(120);
    expect(trace.add(entry('late'))).toBe('late');
  });
});
