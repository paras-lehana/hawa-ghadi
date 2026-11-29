/**
 * The plan: every engine, run in order, for one household and one air series.
 *
 * Responsibility: refuse places outside India, take the planning hours, calibrate them to the
 * family's reading, label each hour, plan every outing on each day, price the whole day's dose per
 * person, the indoor plan, GRAP, the swaps and the weekly ledger, and return one `HouseholdPlan`
 * with a "Why this?" trace entry behind every decision. Boundary: pure; "today" is passed in, no
 * clock, no I/O, no randomness; the model never touches a number here.
 */
import {
  CAL_HALF_LIFE_HOURS,
  CAL_HOLD_HOURS,
  CAL_RATIO_MAX,
  CAL_RATIO_MIN,
} from '../domain/air/calibration.js';
import { hasMetroNear, isInsideIndia } from '../domain/air/cities.js';
import { DISCLAIMER } from '../domain/copy.js';
import { appError, type AppError } from '../errors.js';
import { clipText } from '../format.js';
import { err, ok, type Result } from '../result.js';
import type { AirSeries } from '../schemas/air.js';
import type { PlanDay } from '../schemas/common.js';
import type { Household, Reading } from '../schemas/household.js';
import { MAX_LINE_CHARS } from '../schemas/limits.js';
import type { HouseholdPlan, Swap } from '../schemas/plan.js';
import { categoryOf } from './aqi.js';
import { calibrate, type Calibrated } from './calibrate.js';
import { dayAqis, plannedDays, toHourAir } from './day/hours.js';
import { sensitiveNotes } from './day/sensitive.js';
import { daySummary } from './day/summary.js';
import { doseLine, type PersonOuting } from './doses.js';
import { buildGrap } from './grap.js';
import { buildLedger } from './impact/ledger.js';
import { orderSwaps } from './impact/rank.js';
import { homeSwaps } from './impact/swaps-home.js';
import { routineSwaps } from './impact/swaps-routine.js';
import { buildIndoor } from './indoor.js';
import { indoorByPick } from './room-air.js';
import { planRoutineDay, type RoutineDayResult } from './routine.js';
import { toPlanHours } from './series.js';
import { createTrace, TRACE_IDS, type TraceLog } from './trace.js';
import { cleanestWindow, type WindowSpan, worstWindow } from './windows.js';

/**
 * The headline cleanest and worst stretches: two hours (long enough to plan a trip around)
 * between dawn and 11 pm, when outings happen.
 */
const HEADLINE_SPAN: WindowSpan = { fromHour: 6, toHour: 23, minutes: 120 };
/** The contract shows at most 16 swaps. */
const MAX_SWAPS = 16;

export interface PlanInput {
  readonly household: Household;
  readonly air: AirSeries;
  /** The local calendar date, passed in (core has no clock). */
  readonly today: string;
}

interface DayOutings {
  readonly current: PersonOuting[];
  readonly planned: PersonOuting[];
}

const keyOf = (personId: string, day: PlanDay): string => `${personId}|${day}`;

/** Adds the calibration entry (what was set from which reading) and returns its id. */
function recordCalibration(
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
function indexOutings(
  results: readonly RoutineDayResult[],
): (personId: string, day: PlanDay, which: keyof DayOutings) => readonly PersonOuting[] {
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

/**
 * The household's plan for today and tomorrow, or why one cannot be made.
 * @example
 * const plan = buildPlan({ household: SAMPLES[0].household, air: typicalWinterDay(28.6, 77.1, '2026-11-19'), today: '2026-11-19' });
 * plan.ok && plan.value.days[0]?.category; // 'poor'
 */
export function buildPlan({ household, air, today }: PlanInput): Result<HouseholdPlan, AppError> {
  const { place, people, routines, home } = household;
  if (!isInsideIndia(place.lat, place.lon) || !isInsideIndia(air.lat, air.lon)) {
    return err(
      appError(
        'VALIDATION_FAILED',
        'Hawa Ghadi covers places in India only.',
        'position outside INDIA_BOUNDS',
      ),
    );
  }
  const series = toPlanHours(air, today);
  if (!series.ok) return series;
  const trace = createTrace();
  const calibrated = calibrate(series.value, household.reading, today);
  const calibrationId = recordCalibration(trace, calibrated, household.reading, air.source);
  const hours = toHourAir(calibrated);
  const days = plannedDays(hours.length);
  const dailyIndex = dayAqis(calibrated, days);
  const pm = hours.map((hour) => hour.pm25);
  const aqi = hours.map((hour) => hour.aqi);
  const metro = hasMetroNear(place.lat, place.lon);

  const sets = routines.map((routine) => {
    const onIt = routine.personIds.flatMap((id) => people.find((person) => person.id === id) ?? []);
    return {
      routine,
      results: days.flatMap(
        (day) => planRoutineDay({ routine, people: onIt, day, pm, aqi, metro, trace }) ?? [],
      ),
    };
  });
  const outingsOf = indexOutings(sets.flatMap(({ results }) => results));
  const decisions = sets.flatMap(({ results }) => results.map((result) => result.decision));

  // Both indoor scenarios are modelled once and shared by every person and day.
  const indoorNow = indoorByPick(pm, home, false);
  const indoorPlan = indoorByPick(pm, home, true);
  const doses = days.flatMap((day) =>
    people.map((person) =>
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
  const dailyAqis = dailyIndex.map((day) => day.aqi);
  const indoor = buildIndoor({ home, hours, daysAqi: dailyAqis, trace });
  const grap = buildGrap(place, dailyAqis, trace);
  const windows = (pick: typeof cleanestWindow): HouseholdPlan['cleanest'] =>
    days.flatMap((day) => pick(hours, day, HEADLINE_SPAN) ?? []);
  const cleanest = windows(cleanestWindow);

  const homeList = homeSwaps({
    home,
    people,
    days,
    outdoor: pm,
    outingsOf: (id, day) => outingsOf(id, day, 'planned'),
    trace,
  });
  const homeIds = new Set(homeList.map((swap) => swap.id));
  const swaps: Swap[] = orderSwaps([...homeList, ...routineSwaps(sets, trace)]).slice(0, MAX_SWAPS);
  const ledger = buildLedger({
    decisions,
    routines,
    homeSwaps: swaps.filter((swap) => homeIds.has(swap.id)),
  });

  const labels = new Map(routines.map((routine) => [routine.id, routine.label]));
  const summaries = dailyIndex.map((day) => {
    const own = decisions.filter((decision) => decision.day === day.day);
    return daySummary({
      day,
      cleanest: cleanest.find((window) => window.day === day.day),
      airing: indoor.airing.find((window) => window.day === day.day),
      decisions: own,
      labelOf: (routineId) => labels.get(routineId) ?? routineId,
      purifierHighHours: day.day === 'today' ? indoor.runOnHigh.length : 0,
      grap,
      traceIds: [
        ...new Set([
          calibrationId,
          ...indoor.traceIds,
          ...grap.traceIds,
          ...own.flatMap((decision) => decision.traceIds),
        ]),
      ],
    });
  });
  return ok({
    today,
    placeName: place.name,
    airSource: air.source,
    calibration: {
      ...calibrated.calibration,
      note: clipText(calibrated.calibration.note, MAX_LINE_CHARS),
    },
    days: summaries,
    hours,
    cleanest,
    worst: windows(worstWindow),
    decisions,
    doses,
    indoor,
    swaps,
    ledger,
    grap,
    sensitiveNotes: sensitiveNotes(people, categoryOf(Math.max(0, ...dailyAqis))),
    trace: trace.entries(),
    disclaimer: DISCLAIMER,
  });
}
