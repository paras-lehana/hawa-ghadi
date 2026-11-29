/**
 * The plan: every engine, run in order, for one household and one air series.
 *
 * Responsibility: refuse places outside India, take the planning hours, calibrate them to the
 * family's reading, label each hour, plan every outing on each day, price the whole day's dose per
 * person, the indoor plan, GRAP, the swaps and the weekly ledger, and return one `HouseholdPlan`
 * with a "Why this?" trace entry behind every decision. Boundary: pure; "today" is passed in, no
 * clock, no I/O, no randomness; the model never touches a number here.
 */
import { isInsideIndia } from '../domain/air/cities.js';
import { DISCLAIMER } from '../domain/copy.js';
import { appError, type AppError } from '../errors.js';
import { clipText } from '../format.js';
import { err, ok, type Result } from '../result.js';
import type { AirSeries } from '../schemas/air.js';
import type { Household } from '../schemas/household.js';
import { MAX_LINE_CHARS } from '../schemas/limits.js';
import type { HouseholdPlan } from '../schemas/plan.js';
import { categoryOf } from './aqi.js';
import { calibrate } from './calibrate.js';
import { dayAqis, plannedDays, toHourAir } from './day/hours.js';
import { sensitiveNotes } from './day/sensitive.js';
import { buildGrap } from './grap.js';
import { buildIndoor } from './indoor.js';
import {
  type PlanContext,
  planDoses,
  planOutings,
  planSwaps,
  recordCalibration,
  summariseDays,
} from './plan-steps.js';
import { toPlanHours } from './series.js';
import { createTrace } from './trace.js';
import { cleanestWindow, type WindowSpan, worstWindow } from './windows.js';

/**
 * The headline cleanest and worst stretches: two hours (long enough to plan a trip around)
 * between dawn and 11 pm, when outings happen.
 */
const HEADLINE_SPAN: WindowSpan = { fromHour: 6, toHour: 23, minutes: 120 };

export interface PlanInput {
  readonly household: Household;
  readonly air: AirSeries;
  /** The local calendar date, passed in (core has no clock). */
  readonly today: string;
}

/** True when the household or the air series lies outside India, which the plan does not cover. */
function outsideIndia(household: Household, air: AirSeries): boolean {
  const { lat, lon } = household.place;
  return !isInsideIndia(lat, lon) || !isInsideIndia(air.lat, air.lon);
}

/**
 * The household's plan for today and tomorrow, or why one cannot be made.
 * @example
 * const plan = buildPlan({ household: SAMPLES[0].household, air: typicalWinterDay(28.6, 77.1, '2026-11-19'), today: '2026-11-19' });
 * plan.ok && plan.value.days[0]?.category; // 'poor'
 */
export function buildPlan({ household, air, today }: PlanInput): Result<HouseholdPlan, AppError> {
  if (outsideIndia(household, air)) {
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
  const dailyAqis = dailyIndex.map((day) => day.aqi);
  const context: PlanContext = { household, days, pm: hours.map((hour) => hour.pm25), trace };

  // The steps run in this order so the "Why this?" trace lists its entries the same way each time.
  const outings = planOutings(
    context,
    hours.map((hour) => hour.aqi),
  );
  const doses = planDoses(context, outings.outingsOf);
  const indoor = buildIndoor({ home: household.home, hours, daysAqi: dailyAqis, trace });
  const grap = buildGrap(household.place, dailyAqis, trace);
  const windows = (pick: typeof cleanestWindow): HouseholdPlan['cleanest'] =>
    days.flatMap((day) => pick(hours, day, HEADLINE_SPAN) ?? []);
  const cleanest = windows(cleanestWindow);
  const { swaps, ledger } = planSwaps(context, outings);
  return ok({
    today,
    placeName: household.place.name,
    airSource: air.source,
    calibration: {
      ...calibrated.calibration,
      note: clipText(calibrated.calibration.note, MAX_LINE_CHARS),
    },
    days: summariseDays({
      dailyIndex,
      decisions: outings.decisions,
      routines: household.routines,
      cleanest,
      indoor,
      grap,
      calibrationId,
    }),
    hours,
    cleanest,
    worst: windows(worstWindow),
    decisions: outings.decisions,
    doses,
    indoor,
    swaps,
    ledger,
    grap,
    sensitiveNotes: sensitiveNotes(household.people, categoryOf(Math.max(0, ...dailyAqis))),
    trace: trace.entries(),
    disclaimer: DISCLAIMER,
  });
}
