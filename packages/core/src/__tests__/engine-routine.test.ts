/**
 * Tests for the routine planner (routine.ts, routine-options.ts).
 *
 * Responsibility: pin the candidate modes and start times, mask advice (the NCDC table and the CPCB Moderate rule for sensitive people), and the constraints and objective of the choice. Boundary: mask expectations come from the mask tables and the CPCB index; air is a synthetic two-level day.
 */
import { describe, expect, it } from 'vitest';
import { MASK_AQI_STEPS, MASK_LEVELS, SENSITIVE_MASK_AQI } from '../domain/exposure/masks.js';
import { categoryOf, subIndex } from '../engine/aqi.js';
import { createTrace } from '../engine/trace.js';
import { planRoutineDay, type RoutineDayInput } from '../engine/routine.js';
import { feasibleModes, maskFor, recordMask, startTimes } from '../engine/routine-options.js';
import type { Person, Routine } from '../schemas/household.js';

const person = (ageBand: Person['ageBand'], conditions: Person['conditions'] = []): Person => ({
  id: 'p1',
  label: 'P',
  ageBand,
  conditions,
});
const adult = person('16-60');
const routineOf = (over: Partial<Routine> = {}): Routine => ({
  id: 'r1',
  kind: 'walk',
  label: 'Walk',
  personIds: ['p1'],
  start: '07:00',
  durationMin: 40,
  timing: { kind: 'flexible', earliest: '06:00', latest: '18:00' },
  mode: 'on-foot',
  distanceKm: 0,
  modeCanChange: false,
  ...over,
});
const commute = (over: Partial<Routine> = {}): Routine =>
  routineOf({
    kind: 'commute',
    start: '09:00',
    durationMin: 35,
    mode: 'two-wheeler',
    distanceKm: 12,
    modeCanChange: true,
    timing: { kind: 'fixed' },
    ...over,
  });

/** Dirty morning and evening, clean 14:00-16:00, repeated for both days. */
const dip = (index: number): number => (index % 24 >= 14 && index % 24 <= 16 ? 40 : 160);
const pm = Array.from({ length: 48 }, (_unused, index) => dip(index));
const input = (routine: Routine, over: Partial<RoutineDayInput> = {}): RoutineDayInput => ({
  routine,
  people: [adult],
  day: 'today',
  pm,
  aqi: pm.map((value) => value * 2),
  metro: true,
  trace: createTrace(),
  ...over,
});

describe('feasibleModes', () => {
  it.each([
    { name: 'a family that cannot change the mode', routine: commute({ modeCanChange: false }) },
    { name: 'an outing with no distance', routine: commute({ distanceKm: 0 }) },
    {
      name: 'an outing that stays in one place',
      routine: routineOf({ modeCanChange: true, distanceKm: 3 }),
    },
  ])('keeps only the current mode for $name', ({ routine }) => {
    expect(feasibleModes(routine, [adult], true)).toEqual([routine.mode]);
  });
  it('limits walking to 2 km, cycling to 8 km and autos to 15 km, and the metro to metro cities', () => {
    expect(feasibleModes(commute({ distanceKm: 12 }), [adult], true)).toEqual(
      expect.arrayContaining(['metro', 'auto']),
    );
    expect(feasibleModes(commute({ distanceKm: 12 }), [adult], true)).not.toContain('cycle');
    expect(feasibleModes(commute({ distanceKm: 6 }), [adult], true)).toContain('cycle');
    expect(feasibleModes(commute({ distanceKm: 12 }), [adult], false)).not.toContain('metro');
    expect(feasibleModes(commute({ distanceKm: 12 }), [adult], true)).not.toContain('on-foot');
    expect(feasibleModes(commute({ distanceKm: 20 }), [adult], true)).not.toContain('auto');
    expect(feasibleModes(commute({ distanceKm: 1 }), [adult], true)).toContain('on-foot');
  });
  it('keeps children off a cycle and small children off a two-wheeler, and still offers the current mode', () => {
    const modes = feasibleModes(commute({ mode: 'bus', distanceKm: 3 }), [person('6-10')], true);
    expect(modes).not.toContain('cycle');
    expect(
      feasibleModes(commute({ mode: 'bus', distanceKm: 3 }), [person('1-5')], true),
    ).not.toContain('two-wheeler');
    expect(feasibleModes(commute({ mode: 'school-bus', distanceKm: 3 }), [adult], true)[0]).toBe(
      'school-bus',
    );
  });
});

describe('startTimes', () => {
  it('is the current start for a fixed outing', () => {
    expect(startTimes(commute())).toEqual([540]);
  });
  it('adds every half hour across a flexible window, sorted, with the current start once', () => {
    const times = startTimes(
      routineOf({
        start: '07:10',
        timing: { kind: 'flexible', earliest: '07:00', latest: '08:00' },
      }),
    );
    expect(times).toEqual([420, 430, 450, 480]);
  });
});

describe('maskFor', () => {
  const steps = (aqi: number): number => MASK_AQI_STEPS.filter((limit) => aqi > limit).length;
  it.each([50, 100, 250, 350, 450])(
    'follows the general table for an adult and the sensitive one for an older adult or a condition at AQI %i',
    (aqi) => {
      expect(maskFor([adult], aqi, 'on-foot')).toBe(MASK_LEVELS.general[steps(aqi)]);
      expect(maskFor([person('61-plus')], aqi, 'on-foot')).toBe(MASK_LEVELS.sensitive[steps(aqi)]);
      expect(maskFor([person('16-60', ['asthma'])], aqi, 'on-foot')).toBe(
        MASK_LEVELS.sensitive[steps(aqi)],
      );
    },
  );
  it('says avoid the outing where no respirator fits a small child, and none needed inside a shut AC car', () => {
    expect(maskFor([person('1-5')], 250, 'on-foot')).toBe('avoid-outing');
    expect(maskFor([person('1-5')], 150, 'on-foot')).toBe('none-needed');
    expect(maskFor([adult], 250, 'car-closed-ac')).toBe('none-needed');
    expect(maskFor([person('61-plus')], 250, 'car-closed-ac')).toBe('none-needed');
  });
  it.each([
    ['an older adult', person('61-plus')],
    ['a person with asthma', person('16-60', ['asthma'])],
    ['a person with heart disease', person('16-60', ['heart'])],
    ['a school-age child', person('6-10')],
  ])(
    'recommends an N95 for %s from CPCB Moderate (above 100) up to the NCDC trigger',
    (_who, p) => {
      expect(maskFor([p], SENSITIVE_MASK_AQI, 'on-foot')).toBe('none-needed');
      expect(maskFor([p], SENSITIVE_MASK_AQI + 1, 'on-foot')).toBe('n95-recommended');
      expect(maskFor([adult, p], MASK_AQI_STEPS[0], 'bus')).toBe('n95-recommended');
      expect(maskFor([p], MASK_AQI_STEPS[0] + 1, 'on-foot')).toBe('n95-strongly');
    },
  );
  it('keeps Moderate mask-free for healthy adults, a shut AC car and any outing with a child under 6', () => {
    expect(maskFor([adult], 150, 'on-foot')).toBe('none-needed');
    expect(maskFor([person('61-plus')], 150, 'car-closed-ac')).toBe('none-needed');
    expect(maskFor([person('under-1')], 150, 'on-foot')).toBe('none-needed');
    expect(maskFor([person('61-plus', ['asthma']), person('1-5')], 150, 'on-foot')).toBe(
      'none-needed',
    );
  });
  it('advises an N95 for an older adult with asthma walking at PM2.5 75 µg/m³ (CPCB Moderate)', () => {
    const moderate = Array.from({ length: 48 }, () => 75);
    const dadi = person('61-plus', ['asthma']);
    expect(categoryOf(subIndex('pm25', 75))).toBe('moderate');
    const decision = planRoutineDay(
      input(routineOf({ timing: { kind: 'fixed' } }), {
        people: [dadi],
        pm: moderate,
        aqi: moderate.map((value) => subIndex('pm25', value)),
      }),
    )?.decision;
    expect(decision?.mask).toBe('n95-recommended');
    expect(decision?.traceIds).toEqual(['d-r1-today', 'm-r1-today']);
  });
  it('cites CPCB and NCDC when an outing gets mask advice, and records nothing otherwise', () => {
    const trace = createTrace();
    const at = (people: readonly Person[], id: string): string[] =>
      recordMask({ trace, id, people, aqiMean: 150, advice: maskFor(people, 150, 'on-foot') });
    expect([at([person('61-plus', ['asthma'])], 'm-dadi'), at([adult], 'm-adult')]).toEqual([
      ['m-dadi'],
      [],
    ]);
    expect(trace.entries()).toMatchObject([
      { id: 'm-dadi', sourceIds: ['cpcb-naqi', 'ncdc-advisory'], grade: 'D' },
    ]);
    expect(trace.entries()[0]?.inputs[0]?.value).toBe('150 (CPCB scale)');
  });
});

describe('planRoutineDay', () => {
  it('moves a flexible walk into the clean afternoon and saves dose without extra minutes', () => {
    const result = planRoutineDay(input(routineOf()));
    const decision = result?.decision;
    expect(decision?.unchanged).toBe(false);
    expect(decision?.suggested.start).toMatch(/^1[4-5]:/);
    expect(decision?.suggested.doseUg.mid).toBeLessThan(decision?.current.doseUg.mid ?? 0);
    expect(decision?.suggested.extraMinutes).toBe(0);
    expect(decision?.reason).toContain('less');
    expect(decision?.traceIds).toEqual(['d-r1-today']);
  });
  it('keeps a fixed outing as it is and says why', () => {
    const decision = planRoutineDay(input(routineOf({ timing: { kind: 'fixed' } })))?.decision;
    expect(decision).toMatchObject({ unchanged: true });
    expect(decision?.reason).toContain('keep 07:00');
    expect(decision?.suggested).toEqual(decision?.current);
  });
  it('leaves an outing alone when the gain is under 2% and stays close to now on a tie', () => {
    const flat = Array.from({ length: 48 }, () => 100);
    expect(planRoutineDay(input(routineOf(), { pm: flat, aqi: flat }))?.decision.unchanged).toBe(
      true,
    );
    const nearlyFlat = flat.map((value, index) => (index === 14 ? value - 0.5 : value));
    expect(
      planRoutineDay(input(routineOf(), { pm: nearlyFlat, aqi: nearlyFlat }))?.decision.unchanged,
    ).toBe(true);
  });
  it('suggests the metro for a scooter commute, but never above today’s emissions or beyond 20 extra minutes', () => {
    const result = planRoutineDay(input(commute()));
    expect(result?.decision.suggested.mode).toBe('metro');
    const { current, suggested } = result?.decision ?? {};
    expect(suggested?.emitPm25G.mid).toBeLessThanOrEqual(current?.emitPm25G.mid ?? 0);
    expect(suggested?.extraMinutes).toBeLessThanOrEqual(20);
    const noMetro = planRoutineDay(input(commute(), { metro: false }));
    expect(noMetro?.decision.suggested.mode).not.toBe('metro');
  });
  it('weighs a shut AC car as an alternative but does not suggest it when it emits more than the bus', () => {
    const result = planRoutineDay(input(commute({ mode: 'bus', distanceKm: 6 })));
    expect(result?.decision.suggested.mode).not.toBe('car-closed-ac');
    expect(result?.byMode.map((c) => c.mode)).toContain('car-closed-ac');
    expect(result?.decision.alternatives.length).toBeLessThanOrEqual(4);
    expect(
      result?.decision.alternatives.every(
        (option) => option.mode !== result.decision.suggested.mode,
      ),
    ).toBe(true);
  });
  it('prices every person on the outing and sums them', () => {
    const children = [
      { ...person('6-10'), id: 'p1' },
      { ...person('11-15'), id: 'p2' },
    ];
    const decision = planRoutineDay(
      input(routineOf({ personIds: ['p1', 'p2'] }), { people: children }),
    )?.decision;
    const sum = (decision?.perPerson ?? []).reduce(
      (total, share) => total + share.currentUg.mid,
      0,
    );
    expect(decision?.perPerson.map((share) => share.personId)).toEqual(['p1', 'p2']);
    expect(Math.abs(sum - (decision?.current.doseUg.mid ?? 0))).toBeLessThanOrEqual(1);
  });
  it('declines an outing the forecast does not cover', () => {
    expect(
      planRoutineDay(input(routineOf(), { pm: pm.slice(0, 5), aqi: pm.slice(0, 5) })),
    ).toBeUndefined();
  });
});
