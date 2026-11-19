/**
 * Tests for the household contract and its refinements.
 *
 * Responsibility: an outing must end before midnight, a flexible window must not run backwards, a
 * person is listed once per outing and every outing names household members, ids are unique, the
 * home and place keep their bounds, a reading must be an outdoor one with a date, and typed labels
 * come out redacted. The base household is a sample, so only the varied field is stated. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import * as schemas from '../schemas/index.js';
import type { Household } from '../schemas/index.js';
import { dwarka } from './helpers.js';

const base = dwarka();
const [firstPerson, secondPerson] = base.people;
const [firstRoutine, secondRoutine] = base.routines;
const accepts = (household: unknown): boolean =>
  schemas.householdSchema.safeParse(household).success;
const withRoutine = (patch: Partial<Household['routines'][number]>): Household => ({
  ...base,
  routines: base.routines.map((routine, index) =>
    index === 0 ? { ...routine, ...patch } : routine,
  ),
});
const withHome = (patch: Partial<Household['home']>): Household => ({
  ...base,
  home: { ...base.home, ...patch },
});

describe('householdSchema', () => {
  it.each([
    ['the sample as it is', base, true],
    [
      'an outing that ends exactly at midnight',
      withRoutine({ start: '23:00', durationMin: 60 }),
      true,
    ],
    ['an outing that crosses midnight', withRoutine({ start: '23:30', durationMin: 60 }), false],
    [
      'a flexible window that runs backwards',
      withRoutine({ timing: { kind: 'flexible', earliest: '18:00', latest: '17:00' } }),
      false,
    ],
    [
      'a flexible window of one start',
      withRoutine({ timing: { kind: 'flexible', earliest: '17:00', latest: '17:00' } }),
      true,
    ],
    [
      'a person listed twice on one outing',
      withRoutine({ personIds: [firstPerson?.id ?? '', firstPerson?.id ?? ''] }),
      false,
    ],
    ['an outing for someone outside the household', withRoutine({ personIds: ['nobody'] }), false],
    ['an outing with no one on it', withRoutine({ personIds: [] }), false],
    [
      'two people with one id',
      { ...base, people: [firstPerson, { ...secondPerson, id: firstPerson?.id }] },
      false,
    ],
    [
      'two outings with one id',
      { ...base, routines: [firstRoutine, { ...secondRoutine, id: firstRoutine?.id }] },
      false,
    ],
    ['no people', { ...base, people: [] }, false],
    [
      'too many people',
      {
        ...base,
        people: Array.from({ length: schemas.MAX_PEOPLE + 1 }, (_unused, index) => ({
          ...firstPerson,
          id: `p${index}`,
        })),
      },
      false,
    ],
    ['a bedroom under 4 square metres', withHome({ bedroomM2: 3 }), false],
    ['a 7 metre ceiling', withHome({ ceilingM: 7 }), false],
    ['a 2,500 m3/h purifier', withHome({ purifierCadrM3h: 2500 }), false],
    ['no purifier', withHome({ purifierCadrM3h: 0 }), true],
    ['a lower-case country code', { ...base, place: { ...base.place, countryCode: 'in' } }, false],
    ['a latitude past the pole', { ...base, place: { ...base.place, lat: 91 } }, false],
    ['an unknown key', { ...base, extra: true }, false],
  ])('%s', (_name, household, expected) => expect(accepts(household)).toBe(expected));

  it('redacts a phone number typed into a label', () => {
    const parsed = schemas.householdSchema.parse({
      ...base,
      people: [{ ...firstPerson, label: 'Papa 9876543210' }, ...base.people.slice(1)],
    });
    expect(parsed.people[0]?.label).toBe('Papa [PHONE]');
  });
});

describe('readingSchema', () => {
  const pm25 = {
    kind: 'pm25',
    value: 120,
    date: '2026-11-19',
    at: '07:30',
    source: 'cpcb-station',
  };
  const aqi = { kind: 'aqi', value: 310, date: '2026-11-19', at: '07:30', source: 'cpcb-station' };

  it.each([
    ['a station PM2.5', pm25, true],
    ['an outdoor monitor PM2.5', { ...pm25, source: 'outdoor-monitor' }, true],
    ['a PM2.5 of 1', { ...pm25, value: 1 }, true],
    ['a PM2.5 of 999', { ...pm25, value: 999 }, true],
    ['a PM2.5 of 0', { ...pm25, value: 0 }, false],
    ['a PM2.5 above 999', { ...pm25, value: 1000 }, false],
    ['an indoor or purifier source', { ...pm25, source: 'purifier-display' }, false],
    ['a station AQI', aqi, true],
    ['an AQI above 500', { ...aqi, value: 501 }, false],
    ['a fractional AQI', { ...aqi, value: 310.5 }, false],
    ['an AQI from an outdoor monitor', { ...aqi, source: 'outdoor-monitor' }, false],
    ['a reading without a date', { ...pm25, date: undefined }, false],
    ['a reading with a bad time', { ...pm25, at: '7:30' }, false],
  ])('%s', (_name, reading, expected) =>
    expect(schemas.readingSchema.safeParse(reading).success).toBe(expected),
  );
});
