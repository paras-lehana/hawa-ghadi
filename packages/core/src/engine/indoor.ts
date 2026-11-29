/**
 * The indoor plan: what the bedroom breathes overnight, when to air, which smoke to cut.
 *
 * Responsibility: run the room air model (room-air.ts) over the night with and without the
 * purifier, size the purifier the bedroom needs (4.8 air changes an hour), pick the airing slot
 * (NCDC's 12:00-16:00 on days above AQI 200, else the cleanest half-hour of the day), list the hours
 * to run the purifier on high, and write one card per smoky habit, each with its trace entry.
 * Boundary: pure.
 */
import {
  AIRING_MINUTES,
  AIRING_SLOT_MINUTES,
  DAYTIME_AIRING_HOURS,
  NCDC_AIRING_HOURS,
  PURIFIER_FIELD_FACTOR,
  PURIFIER_MAX_REDUCTION,
  neededCadrM3h,
  roomVolumeM3,
  SEAL_ACH,
} from '../domain/exposure/indoor-model.js';
import { MASK_AQI_STEPS } from '../domain/exposure/masks.js';
import { SOURCE_ADD_CAP_UGM3 } from '../domain/home/fuels.js';
import { HABIT_PROFILE } from '../domain/home/habits.js';
import { PERCENT } from '../domain/units.js';
import { roundTo } from '../format.js';
import { rangeOf, roundRange } from '../range.js';
import {
  clockOf,
  HOURS_PER_DAY,
  MINUTES_PER_HOUR,
  PLAN_DAYS,
  type PlanDay,
  type Range,
} from '../schemas/common.js';
import type { Home } from '../schemas/household.js';
import type { AirWindow, HourAir, IndoorPlan } from '../schemas/plan.js';
import {
  addedPm25,
  hasPurifier,
  indoorSeries,
  isNightHour,
  purifierHours,
  purifierStatus,
} from './room-air.js';
import { TRACE_IDS, type TraceLog } from './trace.js';
import { cleanestWindow } from './windows.js';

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

/** Mean overnight bedroom PM2.5 in each scenario, with the purifier on or off all night. */
function bedroomNightRange(outdoor: readonly number[], home: Home, on: boolean): Range {
  const nights = outdoor
    .slice(0, HOURS_PER_DAY)
    .flatMap((_pm, hour) => (isNightHour(hour) ? [hour] : []));
  const meanNight = (series: readonly number[]): number =>
    nights.reduce((sum, hour) => sum + (series[hour] ?? 0), 0) / nights.length;
  const purifierOn = outdoor.map(() => on);
  return roundRange(
    rangeOf((pick) => meanNight(indoorSeries(outdoor, home, pick, purifierOn))),
    1,
  );
}

/** Records the overnight bedroom estimate and how it was computed; returns the entry's id. */
function recordBedroom(trace: TraceLog, home: Home, without: Range, withPlan: Range): string {
  const seal = SEAL_ACH[home.windowSeal];
  return trace.add({
    id: TRACE_IDS.indoor,
    rule: `Overnight the bedroom is about ${roundTo(without.mid, 0)} µg/m³ without the purifier and ${roundTo(withPlan.mid, 0)} µg/m³ with it.`,
    inputs: [
      {
        label: 'Air exchange, windows shut',
        value: `${seal.low} to ${seal.high} per hour (middle ${seal.mid})`,
      },
      { label: 'Bedroom volume', value: `${roundTo(roomVolumeM3(home), 1)} m³` },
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
}

/** One card per habit the family named: the PM2.5 it adds at home, each with its own trace entry. */
function sourceCutCards(home: Home, trace: TraceLog): IndoorPlan['sourceCuts'] {
  return [...new Set(home.habits)].map((habit) => {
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
}

/**
 * Hours the purifier runs on high on a planned day: the indoor plan schedules today only.
 * @example
 * highHoursOn(plan.indoor, 'tomorrow'); // 0
 */
export function highHoursOn(indoor: IndoorPlan, day: PlanDay): number {
  return day === 'today' ? indoor.runOnHigh.length : 0;
}

/**
 * The indoor plan for the household over the forecast.
 * @example
 * buildIndoor({ home, hours: plan.hours, daysAqi: [245, 210], trace }).purifierStatus; // 'none'
 */
export function buildIndoor({ home, hours, daysAqi, trace }: IndoorInput): IndoorPlan {
  const outdoor = hours.map((hour) => hour.pm25);
  const without = bedroomNightRange(outdoor, home, false);
  const withPlan = bedroomNightRange(outdoor, home, hasPurifier(home));
  // The bedroom entry is recorded before the habit entries, so the trace keeps its order.
  const indoorId = recordBedroom(trace, home, without, withPlan);
  const sourceCuts = sourceCutCards(home, trace);
  return {
    airing: airingWindows(hours, daysAqi),
    airingMinutes: AIRING_MINUTES,
    roomVolumeM3: roundTo(roomVolumeM3(home), 1),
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
