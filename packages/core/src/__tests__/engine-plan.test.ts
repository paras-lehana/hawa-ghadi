/**
 * Tests for the plan assembly (plan.ts).
 *
 * Responsibility: pin the four samples through buildPlan (valid, finite, visibly different), calibration, refusals, short forecasts, trace integrity and the contract's limits. Boundary: every plan is validated with the contract schema; samples are the product's own.
 */
import { describe, expect, it } from 'vitest';
import { DISCLAIMER } from '../domain/copy.js';
import { SAMPLES } from '../domain/samples.js';
import { SOURCE_IDS } from '../domain/sources.js';
import { buildPlan } from '../engine/plan.js';
import type { Household, Routine } from '../schemas/household.js';
import { MAX_PEOPLE, MAX_ROUTINES } from '../schemas/limits.js';
import { householdPlanSchema, type HouseholdPlan } from '../schemas/plan.js';
import {
  dwarka,
  flatAir,
  must,
  personIn,
  planOf,
  routineIn,
  sampleHousehold,
  TODAY,
  typicalAir,
} from './helpers.js';

/** Every number in a value, however deep. */
function numbersIn(value: unknown): number[] {
  if (typeof value === 'number') return [value];
  if (Array.isArray(value)) return value.flatMap(numbersIn);
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(numbersIn) : [];
}
/** Every trace id the plan cites. */
const cited = (plan: HouseholdPlan): string[] => [
  ...plan.days.flatMap((day) => day.traceIds),
  ...plan.decisions.flatMap((decision) => decision.traceIds),
  ...plan.doses.flatMap((line) => line.traceIds),
  ...plan.swaps.flatMap((swap) => swap.traceIds),
  ...plan.indoor.traceIds,
  ...plan.indoor.sourceCuts.flatMap((cut) => cut.traceIds),
  ...plan.grap.traceIds,
];

describe.each(SAMPLES.map((sample) => ({ id: sample.id, household: sample.household })))(
  'the $id sample',
  ({ household }) => {
    const plan = planOf(household);
    it('is a valid plan with only finite numbers', () => {
      expect(householdPlanSchema.safeParse(plan).success).toBe(true);
      expect(numbersIn(plan).every(Number.isFinite)).toBe(true);
    });
    it('fills every part: two days, 48 hours, windows, a dose per person per day, the disclaimer', () => {
      expect(plan).toMatchObject({
        today: TODAY,
        placeName: household.place.name,
        airSource: 'typical-winter-day',
        disclaimer: DISCLAIMER,
      });
      expect(plan.days.map((day) => day.day)).toEqual(['today', 'tomorrow']);
      expect(plan.hours).toHaveLength(48);
      expect(plan.cleanest).toHaveLength(2);
      expect(plan.worst).toHaveLength(2);
      expect(plan.doses).toHaveLength(household.people.length * 2);
      expect(plan.decisions).toHaveLength(household.routines.length * 2);
      expect(plan.doses.every((line) => line.savedPct >= 0 && line.savedPct <= 100)).toBe(true);
    });
    it('cites only trace entries that exist, and only sources in the register', () => {
      const ids = new Set(plan.trace.map((entry) => entry.id));
      expect(ids.size).toBe(plan.trace.length);
      expect(cited(plan).every((id) => ids.has(id))).toBe(true);
      expect(plan.trace.flatMap((entry) => entry.sourceIds).every((id) => SOURCE_IDS.has(id))).toBe(
        true,
      );
    });
    it('is the same every time (pure)', () => {
      expect(planOf(household)).toEqual(plan);
    });
  },
);

describe('the samples together', () => {
  it('give visibly different plans', () => {
    const signatures = SAMPLES.map((sample) => {
      const plan = planOf(sample.household);
      return JSON.stringify([
        plan.days.map((day) => day.category),
        plan.decisions.map((d) => d.suggested.start),
        plan.swaps.slice(0, 3).map((swap) => swap.id),
        plan.ledger.breatheLessUgPerWeek.mid,
        plan.grap.applies,
      ]);
    });
    expect(new Set(signatures).size).toBe(SAMPLES.length);
  });
  it('move the flexible outings to cleaner hours, and the Dwarka walk into the afternoon', () => {
    const plan = planOf(dwarka());
    const walk = plan.decisions.find(
      (decision) => decision.routineId === 'r3' && decision.day === 'today',
    );
    expect(walk?.suggested.start).not.toBe(walk?.current.start);
    expect(walk?.suggested.meanPm25).toBeLessThan(walk?.current.meanPm25 ?? 0);
  });
  it('gives only the NCR samples a GRAP stage and the sensitive household its safety notes', () => {
    expect(SAMPLES.map((sample) => planOf(sample.household).grap.applies)).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect(planOf(dwarka()).sensitiveNotes.length).toBeGreaterThan(0);
    expect(planOf(sampleHousehold('bengaluru-cyclist')).sensitiveNotes).toEqual([]);
  });
});

describe('calibration through the plan', () => {
  const reading = {
    kind: 'pm25',
    value: 300,
    date: TODAY,
    at: '07:30',
    source: 'cpcb-station',
  } as const;
  it('rescales the hours to the reading, keeps the raw model and reports the factor', () => {
    const base = planOf(dwarka());
    const plan = planOf({ ...dwarka(), reading });
    expect(plan.calibration.applied).toBe(true);
    expect(plan.calibration.factor).toBeGreaterThan(1);
    expect(plan.hours.map((hour) => hour.pm25Model)).toEqual(
      base.hours.map((hour) => hour.pm25Model),
    );
    expect(plan.hours[8]?.pm25).toBeGreaterThan(base.hours[8]?.pm25 ?? 0);
    expect(plan.days[0]?.aqi).toBeGreaterThan(base.days[0]?.aqi ?? 0);
    expect(plan.trace.find((entry) => entry.id === 'calibration')?.inputs[0]?.value).toContain(
      'PM2.5 300 at 07:30',
    );
  });
  it('ignores a reading from another day and says so', () => {
    const plan = planOf({ ...dwarka(), reading: { ...reading, date: '2026-11-18' } });
    expect(plan.calibration).toMatchObject({ applied: false, factor: 1 });
    expect(plan.calibration.note).toContain('another day');
  });
  it('describes an AQI reading in the trace', () => {
    const plan = planOf({
      ...dwarka(),
      reading: { kind: 'aqi', value: 250, date: TODAY, at: '16:00', source: 'cpcb-station' },
    });
    expect(plan.trace.find((entry) => entry.id === 'calibration')?.inputs[0]?.value).toContain(
      'AQI 250',
    );
  });
});

describe('refusals and short forecasts', () => {
  const fail = (household: Household, air = typicalAir(household)): string | undefined => {
    const result = buildPlan({ household, air, today: TODAY });
    return result.ok ? undefined : result.error.code;
  };
  it('refuses a place or an air series outside India', () => {
    const abroad = { ...dwarka(), place: { ...dwarka().place, lat: 51.5, lon: -0.1 } };
    expect(fail(abroad)).toBe('VALIDATION_FAILED');
    expect(fail(dwarka(), { ...typicalAir(dwarka()), lat: 51.5, lon: -0.1 })).toBe(
      'VALIDATION_FAILED',
    );
  });
  it('refuses a series that does not start today or has too few hours', () => {
    expect(fail(dwarka(), flatAir(100, { count: 10 }))).toBe('VALIDATION_FAILED');
    expect(
      buildPlan({ household: dwarka(), air: typicalAir(dwarka()), today: '2027-01-01' }).ok,
    ).toBe(false);
  });
  it('plans only today when the forecast ends before tomorrow has enough hours', () => {
    const plan = planOf(dwarka(), flatAir(150, { count: 30 }));
    expect(plan.days.map((day) => day.day)).toEqual(['today']);
    expect(plan.decisions.every((decision) => decision.day === 'today')).toBe(true);
    expect(plan.doses).toHaveLength(dwarka().people.length);
    expect(householdPlanSchema.safeParse(plan).success).toBe(true);
  });
  it('skips an outing the forecast does not cover', () => {
    const late: Routine = {
      ...routineIn(dwarka(), 'r1'),
      id: 'late',
      start: '23:00',
      durationMin: 50,
    };
    const plan = planOf({ ...dwarka(), routines: [late] }, flatAir(150, { count: 40 }));
    expect(plan.decisions.map((decision) => decision.day)).toEqual(['today']);
  });
});

describe('the contract’s limits', () => {
  it('keeps the largest household inside the schema, with overlapping outings never negative', () => {
    const people = Array.from({ length: MAX_PEOPLE }, (_unused, index) => ({
      ...personIn(dwarka(), 'p3'),
      id: `p${index}`,
      label: `Person ${index}`,
    }));
    const routines = Array.from({ length: MAX_ROUTINES }, (_unused, index): Routine => ({
      ...routineIn(dwarka(), 'r3'),
      id: `r${index}`,
      personIds: [`p${index % MAX_PEOPLE}`],
    }));
    const plan = planOf({ ...dwarka(), people, routines });
    expect(householdPlanSchema.safeParse(plan).success).toBe(true);
    expect(plan.doses.every((line) => line.currentUg.low >= 0)).toBe(true);
    expect(plan.trace.length).toBeLessThanOrEqual(120);
  });
  it('returns the same plan as the result value (Result, not an exception)', () => {
    expect(
      must(buildPlan({ household: dwarka(), air: typicalAir(dwarka()), today: TODAY })),
    ).toEqual(planOf(dwarka()));
  });
});
