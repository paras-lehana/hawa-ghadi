/**
 * The steps of the plan: outings, doses, swaps and day summaries, each from one shared context.
 *
 * Responsibility: plan every routine on every day and index each person's outings, price each
 * person's whole-day dose now and with the plan, rank the swaps and total the weekly ledger, write
 * one summary per day, and record the calibration in the trace. Boundary: pure; `buildPlan`
 * (plan.ts) runs the steps in a fixed order, which fixes the order of the "Why this?" trace.
 */
import {
  CAL_HALF_LIFE_HOURS,
  CAL_HOLD_HOURS,
  CAL_RATIO_MAX,
  CAL_RATIO_MIN,
} from '../domain/air/calibration.js';
import { hasMetroNear } from '../domain/air/cities.js';
import type { PlanDay } from '../schemas/common.js';
import type { Household, Reading, Routine } from '../schemas/household.js';
import { MAX_SWAPS } from '../schemas/limits.js';
import type { Decision, Grap, HouseholdPlan, IndoorPlan } from '../schemas/plan.js';
import type { Calibrated } from './calibrate.js';
import type { DayAqi } from './day/hours.js';
import { daySummary } from './day/summary.js';
import { doseLine, type PersonOuting } from './doses.js';
import { buildLedger } from './impact/ledger.js';
import { orderSwaps } from './impact/rank.js';
import { homeSwaps } from './impact/swaps-home.js';
import { routineSwaps, type RoutineSwapInput } from './impact/swaps-routine.js';
import { highHoursOn } from './indoor.js';
import { indoorByPick } from './room-air.js';
import { planRoutineDay, type RoutineDayResult } from './routine.js';
import { TRACE_IDS, type TraceLog } from './trace.js';

interface DayOutings {
  readonly current: PersonOuting[];
  readonly planned: PersonOuting[];
}

/** One person's outings on one day, as the family does them now or as the plan asks. */
type OutingsOf = (
  personId: string,
  day: PlanDay,
  which: keyof DayOutings,
) => readonly PersonOuting[];

/** What every step of the plan shares: the household, the planned days, hourly PM2.5, the trace. */
export interface PlanContext {
  readonly household: Household;
  readonly days: readonly PlanDay[];
  readonly pm: readonly number[];
  readonly trace: TraceLog;
}

/** Every routine planned on every day, with each person's outings indexed for the dose and swaps. */
interface PlannedOutings {
  readonly sets: readonly RoutineSwapInput[];
  readonly decisions: Decision[];
  readonly outingsOf: OutingsOf;
}

const keyOf = (personId: string, day: PlanDay): string => `${personId}|${day}`;

/** Adds the calibration entry (what was set from which reading) and returns its id. */
export function recordCalibration(
  trace: TraceLog,
  calibrated: Calibrated,
  reading: Reading | undefined,
  source: string,
): string {
  const what =
    reading === undefined
      ? 'none'
      : `${reading.kind === 'pm25' ? 'PM2.5' : 'AQI'} ${reading.value} at ${reading.at} on ${reading.date}`;
  return trace.add({
    id: TRACE_IDS.calibration,
    rule: calibrated.calibration.note,
    inputs: [
      { label: 'Reading', value: what },
      { label: 'Factor applied', value: String(calibrated.calibration.factor) },
      { label: 'Air data', value: source },
    ],
    formula: `calibrated = model × (1 + (r − 1) × w); r = reading ÷ model (clamped ${CAL_RATIO_MIN} to ${CAL_RATIO_MAX}); w = 1 until ${CAL_HOLD_HOURS} h after the reading, then halves every ${CAL_HALF_LIFE_HOURS} h`,
    sourceIds: ['cams-bias', 'openmeteo-aq', 'cpcb-naqi'],
    grade: 'D',
  });
}

/**
 * Each person's outings per day, the way the family does them now and the way the plan asks, so
 * the whole-day dose and the home swaps are priced around the same outings.
 */
function indexOutings(results: readonly RoutineDayResult[]): OutingsOf {
  const outings = new Map<string, DayOutings>();
  for (const result of results) {
    for (const [which, candidate] of [
      ['current', result.current],
      ['planned', result.suggested],
    ] as const) {
      for (const share of candidate.people) {
        const key = keyOf(share.personId, result.decision.day);
        const own = outings.get(key) ?? { current: [], planned: [] };
        own[which].push(share.outing);
        outings.set(key, own);
      }
    }
  }
  return (personId, day, which) => outings.get(keyOf(personId, day))?.[which] ?? [];
}

/** Plans every routine on every day (each decision adds its trace entry) and indexes the outings. */
export function planOutings(context: PlanContext, aqi: readonly number[]): PlannedOutings {
  const { household, days, pm, trace } = context;
  const { people, place } = household;
  const metro = hasMetroNear(place.lat, place.lon);
  const sets = household.routines.map((routine) => {
    const onIt = routine.personIds.flatMap((id) => people.find((person) => person.id === id) ?? []);
    return {
      routine,
      results: days.flatMap(
        (day) => planRoutineDay({ routine, people: onIt, day, pm, aqi, metro, trace }) ?? [],
      ),
    };
  });
  const results = sets.flatMap((set) => set.results);
  return {
    sets,
    decisions: results.map((result) => result.decision),
    outingsOf: indexOutings(results),
  };
}

/** Each person's whole-day dose on each day, now and with the plan. */
export function planDoses(context: PlanContext, outingsOf: OutingsOf): HouseholdPlan['doses'] {
  const { household, days, pm, trace } = context;
  // Both indoor scenarios are modelled once and shared by every person and day.
  const indoorNow = indoorByPick(pm, household.home, false);
  const indoorPlan = indoorByPick(pm, household.home, true);
  return days.flatMap((day) =>
    household.people.map((person) =>
      doseLine({
        person,
        day,
        current: outingsOf(person.id, day, 'current'),
        planned: outingsOf(person.id, day, 'planned'),
        indoorNow,
        indoorPlan,
        trace,
      }),
    ),
  );
}

/** The ranked swaps the contract shows, and the weekly ledger with the home swaps among them. */
export function planSwaps(
  context: PlanContext,
  outings: PlannedOutings,
): Pick<HouseholdPlan, 'swaps' | 'ledger'> {
  const { household, days, pm, trace } = context;
  const homeList = homeSwaps({
    home: household.home,
    people: household.people,
    days,
    outdoor: pm,
    outingsOf: (id, day) => outings.outingsOf(id, day, 'planned'),
    trace,
  });
  const homeIds = new Set(homeList.map((swap) => swap.id));
  const swaps = orderSwaps([...homeList, ...routineSwaps(outings.sets, trace)]).slice(0, MAX_SWAPS);
  const ledger = buildLedger({
    decisions: outings.decisions,
    routines: household.routines,
    homeSwaps: swaps.filter((swap) => homeIds.has(swap.id)),
  });
  return { swaps, ledger };
}

export interface SummariesInput {
  readonly dailyIndex: readonly DayAqi[];
  readonly decisions: readonly Decision[];
  readonly routines: readonly Routine[];
  readonly cleanest: HouseholdPlan['cleanest'];
  readonly indoor: IndoorPlan;
  readonly grap: Grap;
  readonly calibrationId: string;
}

/** One summary per day, citing the calibration, indoor, GRAP and outing entries behind it. */
export function summariseDays(input: SummariesInput): HouseholdPlan['days'] {
  const { indoor, grap } = input;
  const labels = new Map(input.routines.map((routine) => [routine.id, routine.label]));
  return input.dailyIndex.map((day) => {
    const own = input.decisions.filter((decision) => decision.day === day.day);
    return daySummary({
      day,
      cleanest: input.cleanest.find((window) => window.day === day.day),
      airing: indoor.airing.find((window) => window.day === day.day),
      decisions: own,
      labelOf: (routineId) => labels.get(routineId) ?? routineId,
      purifierHighHours: highHoursOn(indoor, day.day),
      grap,
      traceIds: [
        ...new Set([
          input.calibrationId,
          ...indoor.traceIds,
          ...grap.traceIds,
          ...own.flatMap((decision) => decision.traceIds),
        ]),
      ],
    });
  });
}
