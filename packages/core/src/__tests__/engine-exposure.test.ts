/**
 * Tests for the exposure and dose engines (exposure.ts, doses.ts).
 *
 * Responsibility: pin ratios by mode, breathing rates, the dose of one outing, the whole-day dose and the Breathe-less line. Boundary: expected doses are rebuilt from the same domain tables the engines read.
 */
import { describe, expect, it } from 'vitest';
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import {
  CIGARETTE_UGM3,
  DAILY_INHALATION,
  INHALATION,
  IR_SCALE_LOW,
} from '../domain/exposure/inhalation.js';
import {
  ACCESS_LEVEL,
  HEAVY_SMOG_UGM3,
  MODE_EXPOSURE,
} from '../domain/exposure/microenvironments.js';
import { dayExposure, doseLine, type PersonOuting } from '../engine/doses.js';
import { backgroundRate, breathingRate, modeRatio, outingExposure } from '../engine/exposure.js';
import { isNightHour, type IndoorByPick } from '../engine/room-air.js';
import { createTrace } from '../engine/trace.js';
import { AGE_BANDS, TRAVEL_MODES, type Person } from '../schemas/household.js';
import { RANGE_PICKS } from '../range.js';

const indoorOf = (level: number): IndoorByPick => ({
  low: Array.from({ length: 48 }, () => level),
  mid: Array.from({ length: 48 }, () => level),
  high: Array.from({ length: 48 }, () => level),
});

describe('modeRatio', () => {
  const mild = HEAVY_SMOG_UGM3 - 50;
  const heavy = HEAVY_SMOG_UGM3 + 50;
  it.each(TRAVEL_MODES.map((mode) => ({ mode, ratios: MODE_EXPOSURE[mode] })))(
    '$mode follows its table row',
    ({ mode, ratios }) => {
      expect(modeRatio(mode, mild, 'mid')).toBe(ratios.mild);
      expect(modeRatio(mode, heavy, 'mid')).toBe(ratios.winter);
      expect(modeRatio(mode, heavy, 'low')).toBe(Math.min(ratios.low, ratios.winter));
      expect(modeRatio(mode, mild, 'high')).toBe(Math.max(ratios.high, ratios.mild));
    },
  );
});

describe('breathing rates', () => {
  it.each(AGE_BANDS)(
    '%s: low is the scaled mean, mid the mean, high the 95th percentile',
    (band) => {
      const [mean = 0, p95 = 0] = INHALATION[band].moderate;
      expect([
        breathingRate(band, 'moderate', 'low'),
        breathingRate(band, 'moderate', 'mid'),
        breathingRate(band, 'moderate', 'high'),
      ]).toEqual([mean * IR_SCALE_LOW, mean, p95]);
      const [dailyMean = 0] = DAILY_INHALATION[band];
      expect(backgroundRate(band, 'mid')).toBeCloseTo(dailyMean / 24, 9);
      expect(backgroundRate(band, 'low')).toBeLessThan(backgroundRate(band, 'high'));
    },
  );
});

describe('outingExposure', () => {
  const input = {
    mode: 'bus',
    minutes: 40,
    stayLevel: null,
    ageBand: '16-60',
    ambient: 200,
  } as const;
  const hours = (minutes: number): number => minutes / 60;
  it('splits a trip into the walk and wait at the stop and the ride, each with its own ratio and rate', () => {
    const access = MODE_EMISSION.bus.accessMin;
    const walk =
      200 *
      modeRatio('on-foot', 200, 'mid') *
      breathingRate('16-60', ACCESS_LEVEL, 'mid') *
      hours(access);
    const ride =
      200 *
      modeRatio('bus', 200, 'mid') *
      breathingRate('16-60', MODE_EXPOSURE.bus.level, 'mid') *
      hours(40 - access);
    expect(outingExposure(input).dose.mid).toBeCloseTo(walk + ride, 9);
    expect(outingExposure(input).expo).toBeCloseTo(
      200 *
        (modeRatio('on-foot', 200, 'mid') * hours(access) +
          modeRatio('bus', 200, 'mid') * hours(40 - access)),
      9,
    );
  });
  it('is ordered low to high, scales with the air within a smog band and caps the walk at the outing length', () => {
    const { dose } = outingExposure(input);
    expect(dose.low).toBeLessThanOrEqual(dose.mid);
    expect(dose.mid).toBeLessThanOrEqual(dose.high);
    expect(outingExposure({ ...input, ambient: 200, mode: 'on-foot' }).dose.mid * 2).toBeCloseTo(
      outingExposure({ ...input, ambient: 400, mode: 'on-foot' }).dose.mid,
      9,
    );
    expect(outingExposure({ ...input, minutes: 5 }).dose.mid).toBeGreaterThan(0);
  });
});

describe('dayExposure and doseLine', () => {
  const person: Person = { id: 'p1', label: 'Papa', ageBand: '16-60', conditions: [] };
  const outing = (startMin: number): PersonOuting => ({
    startMin,
    minutes: 60,
    exposure: outingExposure({
      mode: 'on-foot',
      minutes: 60,
      stayLevel: 'light',
      ageBand: '16-60',
      ambient: 200,
    }),
  });
  it('is the day indoors when there are no outings, sleep hours at the sleep rate', () => {
    const indoor = indoorOf(50);
    const { dose, twa } = dayExposure('16-60', 'today', [], indoor);
    const expected = RANGE_PICKS.map((pick) =>
      Array.from(
        { length: 24 },
        (_unused, hour) =>
          50 *
          (isNightHour(hour)
            ? breathingRate('16-60', 'sleep', pick)
            : backgroundRate('16-60', pick)),
      ).reduce((sum, part) => sum + part, 0),
    );
    expect([dose.low, dose.mid, dose.high]).toEqual(expected.sort((a, b) => a - b));
    expect(twa).toBe(50);
  });
  it('adds an outing and takes its hour away from home, and never lets overlapping outings take more than the hour', () => {
    const indoor = indoorOf(50);
    const one = dayExposure('16-60', 'today', [outing(600)], indoor).dose.mid;
    const twice = dayExposure('16-60', 'today', [outing(600), outing(600)], indoor).dose.mid;
    const homeLess =
      dayExposure('16-60', 'today', [], indoor).dose.mid - 50 * backgroundRate('16-60', 'mid');
    expect(one).toBeCloseTo(homeLess + outing(600).exposure.dose.mid, 9);
    expect(twice).toBeCloseTo(homeLess + 2 * outing(600).exposure.dose.mid, 9);
  });
  it('reports the saving, the cigarettes at 22 µg/m³ and a "Why this?" entry, with a floor at zero', () => {
    const trace = createTrace();
    const line = doseLine({
      person,
      day: 'today',
      current: [outing(480)],
      planned: [outing(600)],
      indoorNow: indoorOf(50),
      indoorPlan: indoorOf(50),
      trace,
    });
    expect(line.savedPct).toBe(0);
    expect(line.cigarettesCurrent).toBeCloseTo(line.cigarettesPlan, 9);
    expect(line.traceIds).toEqual(['dose-p1-today']);
    expect(trace.entries()[0]?.rule).toContain('Papa');
    const better = doseLine({
      person,
      day: 'today',
      current: [outing(480)],
      planned: [],
      indoorNow: indoorOf(50),
      indoorPlan: indoorOf(50),
      trace: createTrace(),
    });
    expect(better.savedPct).toBeGreaterThan(0);
    expect(better.cigarettesCurrent).toBeGreaterThanOrEqual(better.cigarettesPlan);
    expect(better.cigarettesCurrent).toBeCloseTo(
      Math.round(((50 * 23 + 200 * 1.2) / 24 / CIGARETTE_UGM3) * 10) / 10,
      0,
    );
    const none = doseLine({
      person,
      day: 'today',
      current: [],
      planned: [],
      indoorNow: indoorOf(0),
      indoorPlan: indoorOf(0),
      trace: createTrace(),
    });
    expect(none.savedPct).toBe(0);
  });
});
