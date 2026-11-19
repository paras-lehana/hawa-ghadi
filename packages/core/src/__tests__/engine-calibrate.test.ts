/**
 * Tests for the calibration engine (calibrate.ts).
 *
 * Responsibility: pin that the reading sets the level, the model keeps the shape, and every reason a reading is not used is stated. Boundary: expected weights are derived from the calibration constants, not hand-computed.
 */
import { describe, expect, it } from 'vitest';
import {
  CAL_HALF_LIFE_HOURS,
  CAL_HOLD_HOURS,
  CAL_MODEL_FLOOR_UGM3,
  CAL_RATIO_MAX,
  CAL_RATIO_MIN,
} from '../domain/air/calibration.js';
import { pm25ForAqi } from '../engine/aqi.js';
import { calibrate } from '../engine/calibrate.js';
import { toPlanHours } from '../engine/series.js';
import type { Reading } from '../schemas/household.js';
import { flatAir, must, TODAY } from './helpers.js';

const READ_MIN = 7 * 60 + 30;
const pm25Reading = (
  value: number,
  over: Partial<Extract<Reading, { kind: 'pm25' }>> = {},
): Reading => ({
  kind: 'pm25',
  value,
  date: TODAY,
  at: '07:30',
  source: 'cpcb-station',
  ...over,
});
const run = (level: number, reading: Reading | undefined, lead = 0): ReturnType<typeof calibrate> =>
  calibrate(must(toPlanHours(flatAir(level, { lead }), TODAY)), reading, TODAY);

describe('calibrate: readings that are not used', () => {
  it.each([
    { name: 'no reading', result: run(100, undefined), note: 'Add a reading' },
    {
      name: 'another day',
      result: run(100, pm25Reading(200, { date: '2026-11-18' })),
      note: 'another day',
    },
    {
      name: 'a model below the floor',
      result: run(CAL_MODEL_FLOOR_UGM3 - 1, pm25Reading(200)),
      note: 'too low to scale',
    },
    {
      name: 'an AQI reading without 16 hours behind it',
      result: run(100, {
        kind: 'aqi',
        value: 200,
        date: TODAY,
        at: '07:30',
        source: 'cpcb-station',
      }),
      note: 'too short',
    },
  ])('leaves the forecast untouched for $name', ({ result, note }) => {
    expect(result.calibration).toMatchObject({ applied: false, factor: 1 });
    expect(result.calibration.note).toContain(note);
    expect(result.hours.every((hour) => hour.pm25 === hour.pm25Model)).toBe(true);
  });
});

describe('calibrate: a PM2.5 reading', () => {
  const result = run(100, pm25Reading(250), 24);
  const ratio = 2.5;
  const weight = (minutes: number): number =>
    minutes <= READ_MIN + CAL_HOLD_HOURS * 60
      ? 1
      : 0.5 ** ((minutes - READ_MIN - CAL_HOLD_HOURS * 60) / (CAL_HALF_LIFE_HOURS * 60));

  it('reports the factor and a note naming the reading, source and hold', () => {
    expect(result.calibration).toMatchObject({ applied: true, factor: ratio });
    expect(result.calibration.note).toContain('model × 2.5');
    expect(result.calibration.note).toContain('07:30 (CPCB station)');
    expect(result.calibration.note).toContain('Full strength until 13:30');
  });
  it('holds the factor in full, then halves its excess every 12 hours, and keeps the raw model', () => {
    for (const [index, hour] of result.hours.entries()) {
      expect(hour.pm25Model).toBe(100);
      expect(hour.pm25).toBeCloseTo(100 * (1 + (ratio - 1) * weight(index * 60)), 9);
    }
    expect(result.hours[0]?.pm25).toBe(250);
    expect((result.hours[47]?.pm25 ?? 0) < (result.hours[20]?.pm25 ?? 0)).toBe(true);
  });
  it('scales PM10 like PM2.5, leaves the gases alone and gives yesterday full strength', () => {
    expect(result.hours[0]?.pm10).toBeCloseTo(250 * 1.25, 9);
    expect(result.hours[0]).toMatchObject({ no2: 30, o3: 40, co: 1000, so2: 10 });
    expect(result.lead.every((hour) => hour.pm25 === 250)).toBe(true);
  });
  it('says "tomorrow" when full strength runs past midnight', () => {
    expect(run(100, pm25Reading(250, { at: '20:00' })).calibration.note).toContain(
      '02:00 tomorrow',
    );
  });
});

describe('calibrate: an AQI reading and the clamp', () => {
  it('inverts the AQI to a 24-hour PM2.5 and compares it with the 24 hours behind the reading', () => {
    const result = run(
      60,
      { kind: 'aqi', value: 200, date: TODAY, at: '07:30', source: 'cpcb-station' },
      24,
    );
    expect(result.calibration.factor).toBeCloseTo(pm25ForAqi(200) / 60, 2);
    expect(result.calibration.note).toContain('AQI 200');
  });
  it.each([
    { reading: 5000, factor: CAL_RATIO_MAX },
    { reading: 1, factor: CAL_RATIO_MIN },
  ])('limits a reading of $reading to a factor of $factor and says so', ({ reading, factor }) => {
    const result = run(20, pm25Reading(reading));
    expect(result.calibration.factor).toBe(factor);
    expect(result.calibration.note).toContain(
      `Limited to the ${CAL_RATIO_MIN} to ${CAL_RATIO_MAX} range.`,
    );
  });
});
