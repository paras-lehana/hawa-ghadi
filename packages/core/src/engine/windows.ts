/**
 * Cleanest and worst windows of the day, and the mean of an hourly series over any stretch.
 *
 * Responsibility: pick windows from each day's own data (Mumbai's cleanest hour was 22:00, not
 * mid-afternoon), by hourly PM2.5, on a half-hour grid; and average an hourly series over a start
 * and a length in minutes, each hour's value holding for its whole hour. Boundary: pure; ties go
 * to the earliest start; a window that runs past the data is not a candidate.
 */
import { categoryLabel } from '../domain/air/naqi.js';
import { roundTo } from '../format.js';
import {
  clockOf,
  HOURS_PER_DAY,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  type PlanDay,
} from '../schemas/common.js';
import type { AirWindow, HourAir } from '../schemas/plan.js';
import { categoryOf } from './aqi.js';

/** Candidate starts step by this many minutes. */
const WINDOW_STEP_MIN = 30;

/**
 * Time-weighted mean of an hourly series over [startMin, startMin + durationMin), minutes counted
 * from the series' first hour; undefined when the stretch is not fully inside the data.
 * @example
 * meanOver([10, 20], 30, 60); // 15
 */
export function meanOver(
  values: readonly number[],
  startMin: number,
  durationMin: number,
): number | undefined {
  if (
    startMin < 0 ||
    durationMin <= 0 ||
    startMin + durationMin > values.length * MINUTES_PER_HOUR
  ) {
    return undefined;
  }
  let total = 0;
  for (
    let hour = Math.floor(startMin / MINUTES_PER_HOUR);
    hour * MINUTES_PER_HOUR < startMin + durationMin;
    hour += 1
  ) {
    const from = Math.max(startMin, hour * MINUTES_PER_HOUR);
    const to = Math.min(startMin + durationMin, (hour + 1) * MINUTES_PER_HOUR);
    total += (values[hour] ?? 0) * (to - from);
  }
  return total / durationMin;
}

/** Index of a plan day's first hour. */
export function dayOffsetHours(day: PlanDay): number {
  return day === 'today' ? 0 : HOURS_PER_DAY;
}

/** Where a window may fall and how long it is: it starts at `fromHour` or later and ends by `toHour`. */
export interface WindowSpan {
  readonly fromHour: number;
  readonly toHour: number;
  readonly minutes: number;
}

/**
 * The window of a span with the lowest (`cleanest`) or highest mean PM2.5; undefined when no
 * window of that length fits there.
 */
function extremeWindow(
  hours: readonly HourAir[],
  day: PlanDay,
  range: WindowSpan,
  cleanest: boolean,
): AirWindow | undefined {
  const pm = hours.map((hour) => hour.pm25);
  const aqi = hours.map((hour) => hour.aqi);
  const base = dayOffsetHours(day) * MINUTES_PER_HOUR;
  let best: { start: number; mean: number } | undefined;
  for (
    let start = range.fromHour * MINUTES_PER_HOUR;
    start + range.minutes <= range.toHour * MINUTES_PER_HOUR;
    start += WINDOW_STEP_MIN
  ) {
    const mean = meanOver(pm, base + start, range.minutes);
    if (mean === undefined) continue;
    if (best === undefined || (cleanest ? mean < best.mean : mean > best.mean))
      best = { start, mean };
  }
  if (best === undefined) return undefined;
  const meanAqi = Math.round(meanOver(aqi, base + best.start, range.minutes) ?? 0);
  return {
    day,
    start: clockOf(best.start),
    // A window that ends at midnight reads 23:59: the contract has no 24:00.
    end: clockOf(Math.min(best.start + range.minutes, MINUTES_PER_DAY - 1)),
    meanPm25: roundTo(best.mean, 1),
    meanAqi,
    category: categoryOf(meanAqi),
  };
}

/**
 * The cleanest window of a span: `minutes` long, starting at `fromHour` or later, ending by `toHour`.
 * @example
 * cleanestWindow(plan.hours, 'today', { fromHour: 10, toHour: 17, minutes: 30 })?.start; // '14:30'
 */
export function cleanestWindow(
  hours: readonly HourAir[],
  day: PlanDay,
  span: WindowSpan,
): AirWindow | undefined {
  return extremeWindow(hours, day, span, true);
}

/**
 * The worst window of a span.
 * @example
 * worstWindow(plan.hours, 'today', { fromHour: 0, toHour: 24, minutes: 120 })?.start; // '21:00'
 */
export function worstWindow(
  hours: readonly HourAir[],
  day: PlanDay,
  span: WindowSpan,
): AirWindow | undefined {
  return extremeWindow(hours, day, span, false);
}

/**
 * A window as one phrase: when it runs and how clean it is, for the facts and the notices.
 * @example
 * windowPhrase(window); // '14:00 to 16:00, PM2.5 about 48.2 µg/m³ (AQI estimate 80, satisfactory)'
 */
export function windowPhrase(window: AirWindow): string {
  return `${window.start} to ${window.end}, PM2.5 about ${window.meanPm25} µg/m³ (AQI estimate ${window.meanAqi}, ${categoryLabel(window.category)})`;
}
