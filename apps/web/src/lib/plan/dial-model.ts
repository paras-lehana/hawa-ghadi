/**
 * The air clock's drawing plan for one day: an hour bar per hour, the family's outings on a track
 * and the cleanest and worst windows on a rail.
 *
 * Responsibility: turn a plan into SVG path data and text labels (pure, no DOM), so the component
 * only maps them to elements. Bars encode PM2.5 twice, by height and by the category class the
 * component adds, and every shape has a text label for assistive technology. Boundary: reads the
 * plan, never changes it; the shared scale makes Today and Tomorrow directly comparable.
 */
import {
  type AqiCategory,
  type Decision,
  type Household,
  type HouseholdPlan,
  MINUTES_PER_HOUR,
  type PlanDay,
  minutesOfDay,
} from '@hawa-ghadi/core/schemas';
import {
  DIAL_INNER_RADIUS,
  DIAL_RAIL_RADIUS,
  DIAL_TRACK_RADIUS,
  type DialPoint,
  arcPath,
  barOuterRadius,
  pointAt,
  sectorPath,
} from './dial-geometry';
import { formatAmount } from './numbers';
import { decisionsOf, hoursOf, outingInfo, windowsOf } from './plan-view';
import { hourStart, spanWords } from './time';
import { CATEGORY_WORDS } from './words';

/**
 * The shortest scale the bars use (µg/m³): India's 24-hour PM2.5 standard (NAAQS, 60), so a clean
 * day draws short bars instead of stretching to fill the dial.
 */
export const SCALE_FLOOR_PM25 = 60;
/** The raw-model outline is drawn only where the reading moves the value by at least this share. */
const BAND_VISIBLE_SHARE = 0.05;
/** Used to draw an outing whose routine is no longer in the household (a stale proposal). */
const DEFAULT_OUTING_MINUTES = 30;

export interface DialBar {
  readonly hour: number;
  readonly category: AqiCategory;
  readonly path: string;
  /** The raw model's height, drawn as an outline where calibration moved the hour. */
  readonly modelPath: string | undefined;
  readonly label: string;
}

export interface DialOuting {
  readonly n: number;
  readonly routineId: string;
  readonly unchanged: boolean;
  readonly currentArc: string;
  readonly suggestedArc: string;
  /** A dotted line from the old start to the new one (absent when the outing stays). */
  readonly linkArc: string | undefined;
  readonly currentMarker: DialPoint;
  readonly suggestedMarker: DialPoint;
  readonly label: string;
}

export interface DialRail {
  readonly kind: 'cleanest' | 'worst';
  readonly path: string;
  readonly label: string;
}

export interface DialModel {
  readonly bars: readonly DialBar[];
  readonly outings: readonly DialOuting[];
  readonly rails: readonly DialRail[];
}

function scaleOf(plan: HouseholdPlan): number {
  return plan.hours.reduce(
    (most, hour) => Math.max(most, hour.pm25, hour.pm25Model),
    SCALE_FLOOR_PM25,
  );
}

function outingOf(decision: Decision, household: Household, index: number): DialOuting {
  const { routine, title } = outingInfo(household, decision.routineId);
  const length = routine?.durationMin ?? DEFAULT_OUTING_MINUTES;
  const now = minutesOfDay(decision.current.start);
  const next = minutesOfDay(decision.suggested.start);
  return {
    n: index + 1,
    routineId: decision.routineId,
    unchanged: decision.unchanged,
    currentArc: arcPath(now, now + length, DIAL_TRACK_RADIUS),
    suggestedArc: arcPath(next, next + length, DIAL_TRACK_RADIUS),
    linkArc: decision.unchanged ? undefined : arcPath(now, next, DIAL_TRACK_RADIUS),
    currentMarker: pointAt(now, DIAL_TRACK_RADIUS),
    suggestedMarker: pointAt(next, DIAL_TRACK_RADIUS),
    label: decision.unchanged
      ? `Outing ${index + 1}: ${title} stays at ${decision.current.start}`
      : `Outing ${index + 1}: ${title} moves from ${decision.current.start} to ${decision.suggested.start}`,
  };
}

/**
 * Everything the dial draws for one day.
 * @example
 * buildDialModel(plan, household, 'today').bars.length; // 24
 */
export function buildDialModel(plan: HouseholdPlan, household: Household, day: PlanDay): DialModel {
  const scale = scaleOf(plan);
  const bars = hoursOf(plan, day).map((hour): DialBar => {
    const from = hour.hour * MINUTES_PER_HOUR;
    const to = from + MINUTES_PER_HOUR;
    const moved = Math.abs(hour.pm25 - hour.pm25Model) >= hour.pm25Model * BAND_VISIBLE_SHARE;
    return {
      hour: hour.hour,
      category: hour.category,
      path: sectorPath(from, to, DIAL_INNER_RADIUS, barOuterRadius(hour.pm25, scale)),
      modelPath: moved
        ? sectorPath(from, to, DIAL_INNER_RADIUS, barOuterRadius(hour.pm25Model, scale))
        : undefined,
      label: `${hourStart(hour.hour)}: PM2.5 ${formatAmount(hour.pm25)} µg/m³, AQI estimate ${hour.aqi}, ${CATEGORY_WORDS[hour.category]}`,
    };
  });
  const rail = (kind: DialRail['kind'], source: HouseholdPlan['cleanest']): DialRail[] =>
    windowsOf(source, day).map((span) => ({
      kind,
      path: arcPath(minutesOfDay(span.start), minutesOfDay(span.end), DIAL_RAIL_RADIUS),
      label: `${kind === 'cleanest' ? 'Cleanest' : 'Worst'} window ${spanWords(span)}`,
    }));
  return {
    bars,
    outings: decisionsOf(plan, day).map((decision, index) => outingOf(decision, household, index)),
    rails: [...rail('cleanest', plan.cleanest), ...rail('worst', plan.worst)],
  };
}
