/**
 * The room air model: hour-by-hour bedroom PM2.5 from the outdoor series, the home and its purifier.
 *
 * Responsibility: the steady-state room model `C_in = (P·a·C_out + S/V) / (a + k + CADR_eff/V)` run
 * hour by hour for the low, middle and high scenario, with the purifier's rated CADR derated to a
 * field value and its claimed cut capped at 80%, and indoor sources (cooking fuel and habits) added
 * and capped at what solid-fuel kitchens measure, so indoors can exceed outdoors, as Delhi field
 * studies find. Also which hours the purifier runs and how its size compares with the bedroom's
 * need. Boundary: pure numbers; the indoor plan and its trace entries are built in indoor.ts.
 */
import {
  DEPOSITION_PER_H,
  HOME_VOLUME_PER_BEDROOM,
  PENETRATION,
  PURIFIER_FIELD_FACTOR,
  PURIFIER_MAX_REDUCTION,
  neededCadrM3h,
  roomVolumeM3,
  SEAL_ACH,
  SLEEP_FROM_HOUR,
  SLEEP_TO_HOUR,
} from '../domain/exposure/indoor-model.js';
import { MASK_AQI_STEPS } from '../domain/exposure/masks.js';
import { COOKING_FUEL_PROFILE, SOURCE_ADD_CAP_UGM3 } from '../domain/home/fuels.js';
import { HABIT_PROFILE } from '../domain/home/habits.js';
import { UG_PER_MG } from '../domain/units.js';
import type { RangePick } from '../range.js';
import { HOURS_PER_DAY } from '../schemas/common.js';
import type { Home } from '../schemas/household.js';
import type { IndoorPlan } from '../schemas/plan.js';
import { pm25ForAqi } from './aqi.js';

/** Hourly PM2.5 above this (NAQI 200 on the PM2.5 scale) is when the purifier runs on high. */
const RUN_ON_HIGH_PM25 = pm25ForAqi(MASK_AQI_STEPS[0]);
/** A purifier performs worst when its field factor is lowest, so the scenarios pair opposite ends. */
const PURIFIER_PICK: Readonly<Record<RangePick, RangePick>> = {
  low: 'high',
  mid: 'mid',
  high: 'low',
};

/** Whether the home has a purifier at all. */
export function hasPurifier(home: Home): boolean {
  return home.purifierCadrM3h > 0;
}

/**
 * None, undersized or right-sized for the bedroom.
 * @example
 * purifierStatus({ purifierCadrM3h: 0, bedroomM2: 14, ceilingM: 2.75 }); // 'none'
 */
export function purifierStatus(home: Home): IndoorPlan['purifierStatus'] {
  if (!hasPurifier(home)) return 'none';
  return home.purifierCadrM3h >= neededCadrM3h(home) ? 'right-sized' : 'undersized';
}

/** True for the hours the family sleeps in the bedroom (22:00 to 06:00). */
export function isNightHour(hourOfDay: number): boolean {
  return hourOfDay < SLEEP_TO_HOUR || hourOfDay >= SLEEP_FROM_HOUR;
}

/** PM2.5 mass released indoors per day by the cooking fuel and the habits (mg) at one scenario. */
function sourceMgPerDay(home: Home, pick: RangePick): number {
  return home.habits.reduce(
    (sum, habit) => sum + HABIT_PROFILE[habit].mgPerDay[pick],
    COOKING_FUEL_PROFILE[home.cooking].mgPerDay[pick],
  );
}

/** What a source of `mgPerDay` adds to the home's 24-hour PM2.5 with air exchange `a` (µg/m³), capped. */
export function addedPm25(home: Home, mgPerDay: number, exchange: number): number {
  const homeVolume = roomVolumeM3(home) * HOME_VOLUME_PER_BEDROOM;
  const steady =
    (mgPerDay * UG_PER_MG) / HOURS_PER_DAY / homeVolume / (exchange + DEPOSITION_PER_H);
  return Math.min(SOURCE_ADD_CAP_UGM3, steady);
}

/**
 * Hourly indoor PM2.5 (µg/m³) for one scenario, the purifier on or off in each hour.
 * @example
 * indoorSeries([100, 100], home, 'mid', [false, true]); // [about 70, about 25]
 */
export function indoorSeries(
  outdoor: readonly number[],
  home: Home,
  pick: RangePick,
  purifierOn: readonly boolean[],
): number[] {
  const exchange = SEAL_ACH[home.windowSeal][pick];
  const cadrPerVolume =
    (home.purifierCadrM3h * PURIFIER_FIELD_FACTOR[PURIFIER_PICK[pick]]) / roomVolumeM3(home);
  const source = addedPm25(home, sourceMgPerDay(home, pick), exchange);
  const withPurifier = exchange + DEPOSITION_PER_H + cadrPerVolume;
  // The loop constants are computed once per scenario, not per hour.
  return outdoor.map((cOut, hour) => {
    const without = (PENETRATION * exchange * cOut) / (exchange + DEPOSITION_PER_H) + source;
    if (purifierOn[hour] !== true) return without;
    const cleaned =
      (PENETRATION * exchange * cOut) / withPurifier +
      (source * (exchange + DEPOSITION_PER_H)) / withPurifier;
    return Math.max(cleaned, without * (1 - PURIFIER_MAX_REDUCTION));
  });
}

/**
 * Which hours the purifier runs: sleep hours always; for the plan also the hours the outdoor
 * PM2.5 is above NAQI 200. All false for a home without a purifier.
 * @example
 * purifierHours([50, 120], home, true); // [true, true] at hours 0 and 1 (night)
 */
export function purifierHours(outdoor: readonly number[], home: Home, plan: boolean): boolean[] {
  const owned = hasPurifier(home);
  return outdoor.map(
    (pm, hour) => owned && (isNightHour(hour % HOURS_PER_DAY) || (plan && pm > RUN_ON_HIGH_PM25)),
  );
}

/** Hourly indoor PM2.5 (µg/m³) for each scenario over the plan hours. */
export type IndoorByPick = Readonly<Record<RangePick, readonly number[]>>;

/**
 * Indoor PM2.5 for all three scenarios, the purifier running as the family runs it now (sleep hours)
 * or as the plan asks (sleep hours and the smoggy hours).
 * @example
 * indoorByPick(outdoor, home, true).mid.length; // 48
 */
export function indoorByPick(outdoor: readonly number[], home: Home, plan: boolean): IndoorByPick {
  const on = purifierHours(outdoor, home, plan);
  return {
    low: indoorSeries(outdoor, home, 'low', on),
    mid: indoorSeries(outdoor, home, 'mid', on),
    high: indoorSeries(outdoor, home, 'high', on),
  };
}
