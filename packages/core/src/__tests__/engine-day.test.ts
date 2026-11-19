/**
 * Tests for the per-day pieces of the plan (day/hours.ts, day/summary.ts, day/sensitive.ts).
 *
 * Responsibility: pin the hourly rows, the daily index, the day headline and actions, and the safety notes. Boundary: summary inputs are taken from a real plan and edited, never hand-built decisions.
 */
import { describe, expect, it } from 'vitest';
import { SENSITIVE_NOTES } from '../domain/copy.js';
import { aqiFromConcentrations } from '../engine/aqi.js';
import { calibrate } from '../engine/calibrate.js';
import { dayAqis, plannedDays, toHourAir } from '../engine/day/hours.js';
import { sensitiveNotes } from '../engine/day/sensitive.js';
import { daySummary, type DaySummaryInput } from '../engine/day/summary.js';
import { toPlanHours } from '../engine/series.js';
import type { Person } from '../schemas/household.js';
import { dwarka, flatAir, must, planOf, TODAY } from './helpers.js';

const calibrated = (level: number, lead = 24, count = 48): ReturnType<typeof calibrate> =>
  calibrate(must(toPlanHours(flatAir(level, { lead, count }), TODAY)), undefined, TODAY);

describe('toHourAir', () => {
  const rows = toHourAir(calibrated(123.456));
  it('labels the day and hour and rounds to what the table prints', () => {
    expect(rows).toHaveLength(48);
    expect(rows[30]).toMatchObject({ day: 'tomorrow', hour: 6, pm25: 123.5, pm25Model: 123.5 });
  });
  it('estimates the hour from PM2.5 and PM10 only, so ozone never names it', () => {
    const expected = aqiFromConcentrations({ pm25: 123.456, pm10: 123.456 * 1.25 });
    expect(rows[0]).toMatchObject({
      aqi: expected?.aqi,
      category: expected?.category,
      dominant: expected?.dominant,
    });
    expect(rows.every((row) => row.dominant === 'pm25' || row.dominant === 'pm10')).toBe(true);
  });
  it('falls back to PM2.5 alone when PM10 is missing', () => {
    const planned = must(toPlanHours(flatAir(80), TODAY));
    const noPm10 = { ...planned, hours: planned.hours.map((hour) => ({ ...hour, pm10: null })) };
    expect(toHourAir(calibrate(noPm10, undefined, TODAY))[0]).toMatchObject({
      dominant: 'pm25',
      aqi: aqiFromConcentrations({ pm25: 80 })?.aqi,
    });
  });
});

describe('plannedDays and dayAqis', () => {
  it.each([
    { hours: 48, days: ['today', 'tomorrow'] },
    { hours: 40, days: ['today', 'tomorrow'] },
    { hours: 39, days: ['today'] },
    { hours: 16, days: ['today'] },
    { hours: 15, days: [] },
  ])('plans $days from $hours hours', ({ hours, days }) => {
    expect(plannedDays(hours)).toEqual(days);
  });
  it('builds each day’s index from the 24 hours ending 16:00 with yesterday as lead', () => {
    const [today, tomorrow] = dayAqis(calibrated(100), ['today', 'tomorrow']);
    const expected = aqiFromConcentrations({ pm25: 100, pm10: 125, no2: 30, so2: 10, co: 1000 });
    expect(today).toMatchObject({
      day: 'today',
      aqi: expected?.aqi,
      category: expected?.category,
      meanPm25: 100,
    });
    expect(tomorrow?.day).toBe('tomorrow');
  });
});

describe('daySummary', () => {
  const plan = planOf(dwarka());
  const today = plan.decisions.filter((decision) => decision.day === 'today');
  const base = (): DaySummaryInput => ({
    day: { day: 'today', aqi: 250, category: 'poor', dominant: 'pm25', meanPm25: 100.5 },
    cleanest: plan.cleanest[0],
    airing: plan.indoor.airing[0],
    decisions: today.map((decision) => ({ ...decision, mask: 'n95-strongly' })),
    labelOf: (id) => `outing ${id}`,
    purifierHighHours: 9,
    grap: { ...plan.grap, applies: true, impliedStage: 2 },
    traceIds: Array.from({ length: 20 }, (_unused, index) => `t${index}`),
  });
  it('writes a headline from the day’s own numbers and the best two hours', () => {
    const { headline } = daySummary(base());
    expect(headline).toContain('Today: poor air. AQI estimate 250');
    expect(headline).toContain('mean PM2.5 100.5 µg/m³');
    expect(headline).toContain(`${plan.cleanest[0]?.start} to ${plan.cleanest[0]?.end}`);
  });
  it('lists windows shut, NCDC airing, masks, purifier and GRAP, most important first, at most six', () => {
    const { actions, traceIds } = daySummary(base());
    expect(actions).toHaveLength(5);
    expect(actions[0]).toContain('windows and doors shut');
    expect(actions[1]).toContain('between 12:00 and 16:00');
    expect(actions[2]).toContain('N95');
    expect(actions[3]).toContain('9 hours');
    expect(actions[4]).toContain('GRAP Stage 2');
    expect(traceIds).toHaveLength(12);
  });
  it('names who stays in, and says nothing about shutting windows on an easier day', () => {
    const input = base();
    const calm = daySummary({
      ...input,
      day: { ...input.day, aqi: 120, category: 'moderate' },
      decisions: today.map((decision) => ({ ...decision, mask: 'avoid-outing' })),
      cleanest: undefined,
      airing: undefined,
      purifierHighHours: 0,
      grap: { ...plan.grap, impliedStage: 0 },
    });
    expect(calm.actions).toEqual([
      expect.stringContaining('Skip, shorten or move indoors: outing r1'),
    ]);
    expect(calm.headline).not.toContain('Best two hours');
  });
});

describe('sensitiveNotes', () => {
  const person = (ageBand: Person['ageBand'], conditions: Person['conditions'] = []): Person => ({
    id: 'p',
    label: 'x',
    ageBand,
    conditions,
  });
  it.each([
    { people: [person('16-60')], worst: 'severe', groups: [] },
    { people: [person('6-10')], worst: 'good', groups: [] },
    { people: [person('6-10')], worst: 'moderate', groups: ['child'] },
    { people: [person('under-1')], worst: 'moderate', groups: [] },
    { people: [person('under-1')], worst: 'poor', groups: ['infant'] },
    {
      people: [person('61-plus', ['asthma']), person('16-60', ['asthma', 'heart'])],
      worst: 'poor',
      groups: ['elder', 'asthma', 'heart'],
    },
  ] as const)('gives $groups for $worst air', ({ people, worst, groups }) => {
    const expected = groups.map((group) => SENSITIVE_NOTES[group].text);
    expect(sensitiveNotes(people, worst)).toEqual(expected);
  });
});
