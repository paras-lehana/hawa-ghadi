/**
 * Indoor air: what the bedroom breathes, what the purifier does, when to air, which smoke to cut.
 *
 * Responsibility: the steady-state room model `C_in = (P·a·C_out + S/V) / (a + k + CADR_eff/V)` run
 * hour by hour for the low, middle and high scenario, with the purifier's rated CADR derated to a
 * field value and its claimed cut capped at 80%, indoor sources (cooking fuel and habits) added
 * and capped at what solid-fuel kitchens measure, and a source term that can push indoors above
 * outdoors, as Delhi field studies find. On top: the purifier size needed (4.8 air changes an hour),
 * the airing slot (NCDC's 12:00-16:00 on days above AQI 200, else the cleanest half-hour of the
 * day), the hours to run the purifier on high, and one card per smoky habit. Boundary: pure.
 */
import {
  AIRING_MINUTES,
  AIRING_SLOT_MINUTES,
  DAYTIME_AIRING_HOURS,
  DEPOSITION_PER_H,
  HOME_VOLUME_PER_BEDROOM,
  NCDC_AIRING_HOURS,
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
import { PERCENT, UG_PER_MG } from '../domain/units.js';
import { roundTo } from '../format.js';
import { rangeOf, roundRange, type RangePick } from '../range.js';
import { clockOf, HOURS_PER_DAY, MINUTES_PER_HOUR, PLAN_DAYS } from '../schemas/common.js';
import type { Home } from '../schemas/household.js';
import type { AirWindow, HourAir, IndoorPlan } from '../schemas/plan.js';
import { pm25ForAqi } from './aqi.js';
import { TRACE_IDS, type TraceLog } from './trace.js';
import { cleanestWindow } from './windows.js';

/** Hourly PM2.5 above this (NAQI 200 on the PM2.5 scale) is when the purifier runs on high. */
const RUN_ON_HIGH_PM25 = pm25ForAqi(MASK_AQI_STEPS[0]);
/** A purifier performs worst when its field factor is lowest, so the scenarios pair opposite ends. */
const PURIFIER_PICK: Readonly<Record<RangePick, RangePick>> = {
  low: 'high',
  mid: 'mid',
  high: 'low',
};

/**
 * None, undersized or right-sized for the bedroom.
 * @example
 * purifierStatus({ purifierCadrM3h: 0, bedroomM2: 14, ceilingM: 2.75 }); // 'none'
 */
export function purifierStatus(home: Home): IndoorPlan['purifierStatus'] {
  if (home.purifierCadrM3h <= 0) return 'none';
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
function addedPm25(home: Home, mgPerDay: number, exchange: number): number {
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
  const owned = home.purifierCadrM3h > 0;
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

export interface IndoorInput {
  readonly home: Home;
  readonly hours: readonly HourAir[];
  /** The daily index of each planned day, today first (decides the airing hours). */
  readonly daysAqi: readonly number[];
  readonly trace: TraceLog;
}

/** One airing slot per planned day, in NCDC's window on days above AQI 200, else the cleanest half-hour of the day. */
function airingWindows(hours: readonly HourAir[], daysAqi: readonly number[]): AirWindow[] {
  return PLAN_DAYS.flatMap((day, index) => {
    const aqi = daysAqi[index];
    if (aqi === undefined) return [];
    const range = aqi > MASK_AQI_STEPS[0] ? NCDC_AIRING_HOURS : DAYTIME_AIRING_HOURS;
    const slot = cleanestWindow(hours, day, {
      fromHour: range.from,
      toHour: range.to,
      minutes: AIRING_SLOT_MINUTES,
    });
    return slot === undefined ? [] : [slot];
  });
}

/**
 * The indoor plan for the household over the forecast.
 * @example
 * buildIndoor({ home, hours: plan.hours, daysAqi: [245, 210], trace }).purifierStatus; // 'none'
 */
export function buildIndoor({ home, hours, daysAqi, trace }: IndoorInput): IndoorPlan {
  const outdoor = hours.map((hour) => hour.pm25);
  const nights = outdoor
    .slice(0, HOURS_PER_DAY)
    .flatMap((_pm, hour) => (isNightHour(hour) ? [hour] : []));
  const meanNight = (series: readonly number[]): number =>
    nights.reduce((sum, hour) => sum + (series[hour] ?? 0), 0) / nights.length;
  const owned = home.purifierCadrM3h > 0;
  const bedroom = (on: boolean): IndoorPlan['bedroomPm25With'] =>
    roundRange(
      rangeOf((pick) =>
        meanNight(
          indoorSeries(
            outdoor,
            home,
            pick,
            outdoor.map(() => on),
          ),
        ),
      ),
      1,
    );
  const without = bedroom(false);
  const withPlan = bedroom(owned);
  const volume = roomVolumeM3(home);
  const seal = SEAL_ACH[home.windowSeal];
  const indoorId = trace.add({
    id: TRACE_IDS.indoor,
    rule: `Overnight the bedroom is about ${roundTo(without.mid, 0)} µg/m³ without the purifier and ${roundTo(withPlan.mid, 0)} µg/m³ with it.`,
    inputs: [
      {
        label: 'Air exchange, windows shut',
        value: `${seal.low} to ${seal.high} per hour (middle ${seal.mid})`,
      },
      { label: 'Bedroom volume', value: `${roundTo(volume, 1)} m³` },
      { label: 'Purifier rated CADR', value: `${home.purifierCadrM3h} m³/h` },
      {
        label: 'Share of rated CADR delivered',
        value: `${PURIFIER_FIELD_FACTOR.low} to ${PURIFIER_FIELD_FACTOR.high}`,
      },
    ],
    formula: `C_in = (P·a·C_out + S/V) / (a + k + CADR_eff/V), the cut capped at ${PURIFIER_MAX_REDUCTION * PERCENT}%, sources capped at ${SOURCE_ADD_CAP_UGM3} µg/m³`,
    sourceIds: ['liao-2019', 'aham', 'vyas-2016', 'chen-2015', 'epic-delhi-homes'],
    grade: 'D',
  });
  const sourceCuts = [...new Set(home.habits)].map((habit) => {
    const profile = HABIT_PROFILE[habit];
    const addsPm25 = roundRange(
      rangeOf((pick) => addedPm25(home, profile.mgPerDay[pick], SEAL_ACH[home.windowSeal][pick])),
      1,
    );
    const id = trace.add({
      id: `habit-${habit}`,
      rule: `${profile.cutTitle}: this habit adds about ${roundTo(addsPm25.mid, 0)} µg/m³ to the home's 24-hour PM2.5.`,
      inputs: [
        {
          label: 'Released per day',
          value: `${profile.mgPerDay.low} to ${profile.mgPerDay.high} mg`,
        },
      ],
      formula: `added PM2.5 = M / (V × (a + k) × ${HOURS_PER_DAY}), capped at ${SOURCE_ADD_CAP_UGM3} µg/m³`,
      sourceIds: profile.sourceIds,
      grade: 'D',
    });
    return { habit, addsPm25, advice: profile.advice, traceIds: [id] };
  });
  return {
    airing: airingWindows(hours, daysAqi),
    airingMinutes: AIRING_MINUTES,
    roomVolumeM3: roundTo(volume, 1),
    purifierStatus: purifierStatus(home),
    neededCadrM3h: neededCadrM3h(home),
    bedroomPm25Without: without,
    bedroomPm25With: withPlan,
    runOnHigh: purifierHours(outdoor, home, true)
      .slice(0, HOURS_PER_DAY)
      .flatMap((on, hour) => (on ? [clockOf(hour * MINUTES_PER_HOUR)] : [])),
    sourceCuts,
    traceIds: [indoorId],
  };
}
