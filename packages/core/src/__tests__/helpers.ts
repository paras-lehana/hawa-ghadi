/**
 * Test helpers for the engine tests: sample plans, synthetic air series and result unwrapping.
 *
 * Responsibility: build the inputs the engine tests pin (a date, an air series shaped by a function,
 * a sample household with edits) so each test states only what it varies. Boundary: test code only;
 * nothing here is imported by the product.
 */
import { typicalWinterDay } from '../domain/air/typical-day.js';
import { SAMPLES } from '../domain/samples.js';
import { addDaysIso, hourStamp } from '../dates.js';
import { HOURS_PER_DAY } from '../schemas/common.js';
import { buildPlan } from '../engine/plan.js';
import type { Result } from '../result.js';
import type { AirSeries } from '../schemas/air.js';
import type { Home, Household, Person, Routine } from '../schemas/household.js';
import type { HouseholdPlan } from '../schemas/plan.js';

export const TODAY = '2026-11-19';

/** The value of an Ok result, or a thrown error naming the failure. */
export function must<T>(result: Result<T>): T {
  if (!result.ok)
    throw new Error(`${result.error.code}: ${result.error.internalHint ?? result.error.message}`);
  return result.value;
}

/** A sample household by id. */
export function sampleHousehold(id: string): Household {
  const found = SAMPLES.find((sample) => sample.id === id);
  if (found === undefined) throw new Error(`no sample ${id}`);
  return found.household;
}

/** The Dwarka sample. */
export const dwarka = (): Household => sampleHousehold('dwarka-family');

/** A person of a household by id. */
export function personIn(household: Household, id: string): Person {
  const found = household.people.find((person) => person.id === id);
  if (found === undefined) throw new Error(`no person ${id}`);
  return found;
}

/** An outing of a household by id. */
export function routineIn(household: Household, id: string): Routine {
  const found = household.routines.find((routine) => routine.id === id);
  if (found === undefined) throw new Error(`no routine ${id}`);
  return found;
}

/** A household with its home edited. */
export function withHome(household: Household, patch: Partial<Home>): Household {
  return { ...household, home: { ...household.home, ...patch } };
}

/** The typical winter day for a household's place (never null, every pollutant present). */
export function typicalAir(household: Household): AirSeries {
  return typicalWinterDay(household.place.lat, household.place.lon, TODAY);
}

export interface AirOptions {
  /** PM2.5 per hour counted from the series' first hour; null makes a gap. */
  readonly pm25: (index: number) => number | null;
  /** Hours before today 00:00 (yesterday's lead), and hours from today 00:00 on. */
  readonly lead?: number;
  readonly count?: number;
}

/** An air series in Delhi with the given PM2.5 shape; PM10 is a quarter above, the gases are fixed. */
export function airOf({ pm25, lead = 0, count = 48 }: AirOptions): AirSeries {
  const hours = Array.from({ length: lead + count }, (_unused, index) => {
    const offset = index - lead;
    const day = addDaysIso(TODAY, Math.floor(offset / HOURS_PER_DAY));
    const value = pm25(index);
    return {
      t: hourStamp(day, ((offset % HOURS_PER_DAY) + HOURS_PER_DAY) % HOURS_PER_DAY),
      pm25: value,
      pm10: value === null ? null : value * 1.25,
      no2: 30,
      o3: 40,
      co: 1000,
      so2: 10,
    };
  });
  return {
    source: 'cams-forecast',
    timezone: 'Asia/Kolkata',
    lat: 28.6,
    lon: 77.1,
    hours,
    attribution: 'test series',
  };
}

/** A flat series at one level. */
export const flatAir = (level: number, options: Omit<AirOptions, 'pm25'> = {}): AirSeries =>
  airOf({ ...options, pm25: () => level });

/** The plan for a household on a series (default: its typical winter day); throws when none can be made. */
export function planOf(
  household: Household,
  air: AirSeries = typicalAir(household),
): HouseholdPlan {
  return must(buildPlan({ household, air, today: TODAY }));
}
