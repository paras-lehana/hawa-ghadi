/**
 * Tests for the indoor engine (indoor.ts).
 *
 * Responsibility: pin purifier status, the room model with and without a purifier, the hours it runs on high and the indoor plan. Boundary: the model is checked against its own formula and the domain constants.
 */
import { describe, expect, it } from 'vitest';
import {
  AIRING_MINUTES,
  DAYTIME_AIRING_HOURS,
  NCDC_AIRING_HOURS,
  PENETRATION,
  DEPOSITION_PER_H,
  SEAL_ACH,
  SLEEP_FROM_HOUR,
  SLEEP_TO_HOUR,
  neededCadrM3h,
} from '../domain/exposure/indoor-model.js';
import { HABIT_PROFILE } from '../domain/home/habits.js';
import { buildIndoor } from '../engine/indoor.js';
import { indoorSeries, isNightHour, purifierHours, purifierStatus } from '../engine/room-air.js';
import { createTrace } from '../engine/trace.js';
import { RANGE_PICKS } from '../range.js';
import { dwarka, planOf, withHome } from './helpers.js';

const clean = withHome(dwarka(), { cooking: 'induction', habits: [], purifierCadrM3h: 0 }).home;
const hours48 = (level: number): number[] => Array.from({ length: 48 }, () => level);

describe('purifierStatus and isNightHour', () => {
  const needed = neededCadrM3h(clean);
  it.each([
    { cadr: 0, status: 'none' },
    { cadr: needed - 10, status: 'undersized' },
    { cadr: needed, status: 'right-sized' },
    { cadr: needed + 200, status: 'right-sized' },
  ])('a purifier of $cadr m³/h is $status', ({ cadr, status }) => {
    expect(purifierStatus({ ...clean, purifierCadrM3h: cadr })).toBe(status);
  });
  it('treats 22:00 to 06:00 as sleep', () => {
    const night = Array.from({ length: 24 }, (_unused, hour) => hour).filter(isNightHour);
    expect(night).toEqual([
      ...Array(SLEEP_TO_HOUR).keys(),
      ...Array.from({ length: 24 - SLEEP_FROM_HOUR }, (_unused, i) => SLEEP_FROM_HOUR + i),
    ]);
  });
});

describe('indoorSeries', () => {
  it.each(RANGE_PICKS)(
    'follows the steady-state model with no sources and no purifier (%s)',
    (pick) => {
      const a = SEAL_ACH[clean.windowSeal][pick];
      const [indoor] = indoorSeries([200], clean, pick, [false]);
      expect(indoor).toBeCloseTo((PENETRATION * a * 200) / (a + DEPOSITION_PER_H), 9);
    },
  );
  it('is lower with the purifier on, but never by more than the 80% cap', () => {
    const owned = { ...clean, purifierCadrM3h: 5000 };
    const [off] = indoorSeries([200], owned, 'mid', [false]);
    const [on] = indoorSeries([200], owned, 'mid', [true]);
    expect(on).toBeLessThan(off ?? 0);
    expect(on).toBeCloseTo((off ?? 0) * 0.2, 9);
    const [small] = indoorSeries([200], { ...clean, purifierCadrM3h: 50 }, 'mid', [true]);
    expect(small).toBeGreaterThan(on ?? 0);
  });
  it('can read above outdoors when the home has its own smoke', () => {
    const smoky = { ...clean, cooking: 'biomass' } as const;
    expect(indoorSeries([10], smoky, 'mid', [false])[0]).toBeGreaterThan(10);
  });
});

describe('purifierHours and indoorByPick', () => {
  const owned = { ...clean, purifierCadrM3h: 300 };
  const smoggyNoon = hours48(40).map((pm, hour) => (hour === 12 ? 200 : pm));
  it('runs only at night now and also in smoggy hours under the plan, and never without a purifier', () => {
    const now = purifierHours(smoggyNoon, owned, false);
    const plan = purifierHours(smoggyNoon, owned, true);
    expect(now.filter(Boolean)).toHaveLength(16);
    expect(plan[12]).toBe(true);
    expect(now[12]).toBe(false);
    expect(purifierHours(smoggyNoon, clean, true).some(Boolean)).toBe(false);
  });
});

describe('buildIndoor', () => {
  const { hours } = planOf(dwarka());
  const build = (home: typeof clean, daysAqi: number[]): ReturnType<typeof buildIndoor> =>
    buildIndoor({ home, hours, daysAqi, trace: createTrace() });
  const inHours = (start: string, range: { from: number; to: number }): boolean => {
    const hour = Number(start.slice(0, 2));
    return hour >= range.from && hour < range.to;
  };
  it('airs in NCDC’s 12:00 to 16:00 on days above AQI 200 and in the cleanest daytime half hour otherwise', () => {
    const indoor = build(clean, [250, 150]);
    expect(indoor.airing.map((window) => window.day)).toEqual(['today', 'tomorrow']);
    expect(inHours(indoor.airing[0]?.start ?? '', NCDC_AIRING_HOURS)).toBe(true);
    expect(inHours(indoor.airing[1]?.start ?? '', DAYTIME_AIRING_HOURS)).toBe(true);
    expect(indoor.airingMinutes).toBe(AIRING_MINUTES);
    expect(build(clean, [250]).airing).toHaveLength(1);
  });
  it('sizes the purifier for the bedroom and reports the status', () => {
    const indoor = build({ ...clean, purifierCadrM3h: 40 }, [200, 200]);
    expect(indoor).toMatchObject({
      neededCadrM3h: neededCadrM3h(clean),
      purifierStatus: 'undersized',
      traceIds: ['indoor'],
    });
    expect(indoor.roomVolumeM3).toBeCloseTo(clean.bedroomM2 * clean.ceilingM, 1);
  });
  it('gives a home with a purifier a cleaner bedroom and the run-on-high hours, and one without neither', () => {
    const owned = build({ ...clean, purifierCadrM3h: 300 }, [200, 200]);
    expect(owned.bedroomPm25With.mid).toBeLessThan(owned.bedroomPm25Without.mid);
    expect(owned.runOnHigh.length).toBeGreaterThanOrEqual(16 - 8);
    expect(owned.runOnHigh).toContain('23:00');
    const bare = build(clean, [200, 200]);
    expect(bare.bedroomPm25With).toEqual(bare.bedroomPm25Without);
    expect(bare.runOnHigh).toEqual([]);
  });
  it('makes one card per distinct habit with its range, advice and sources', () => {
    const trace = createTrace();
    const indoor = buildIndoor({
      home: { ...clean, habits: ['incense', 'coal-angithi', 'incense'] },
      hours,
      daysAqi: [100],
      trace,
    });
    expect(indoor.sourceCuts.map((cut) => cut.habit)).toEqual(['incense', 'coal-angithi']);
    expect(indoor.sourceCuts[1]?.advice).toBe(HABIT_PROFILE['coal-angithi'].advice);
    expect(indoor.sourceCuts[1]?.addsPm25.mid).toBeGreaterThan(
      indoor.sourceCuts[0]?.addsPm25.mid ?? 0,
    );
    expect(trace.entries().map((entry) => entry.id)).toEqual([
      'indoor',
      'habit-incense',
      'habit-coal-angithi',
    ]);
  });
});
