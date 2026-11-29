/**
 * The 48 planning hours: today and tomorrow from local midnight, gaps filled.
 *
 * Responsibility: take the server's hourly series (which may start yesterday for the 24-hour
 * averages) and return the hours the engines plan on, with `null` gaps filled by linear
 * interpolation when short and by the nearest value when long, and the day before as `lead`.
 * Boundary: pure; rejects a series that does not reach today or has fewer than 24 usable PM2.5
 * hours, because a plan built on less would be a guess dressed as a forecast.
 */
import { appError, type AppError } from '../errors.js';
import { err, ok, type Result } from '../result.js';
import type { AirHour, AirSeries } from '../schemas/air.js';
import { HOURS_PER_DAY } from '../schemas/common.js';
import { PLAN_HOURS } from '../schemas/limits.js';

/** Gaps up to this many hours are interpolated; longer ones take the nearest value (the model's own steps are hourly). */
const MAX_INTERPOLATED_GAP = 3;
/** A plan needs one full day of PM2.5 at least. */
const MIN_USABLE_HOURS = HOURS_PER_DAY;

/** One planning hour after gap-filling: PM2.5 is always present, the rest may still be missing. */
export interface SeriesHour {
  readonly t: string;
  readonly pm25: number;
  readonly pm10: number | null;
  readonly no2: number | null;
  readonly o3: number | null;
  readonly co: number | null;
  readonly so2: number | null;
}

export interface PlanSeries {
  /** Up to 24 hours before today 00:00 (empty when the series starts today). */
  readonly lead: readonly SeriesHour[];
  /** Up to 48 hours from today 00:00; the first 24 are today. */
  readonly hours: readonly SeriesHour[];
}

type Column = readonly (number | null)[];

/** Fills `null`s: linear across short gaps with a known value on both sides, else the nearest known value. */
function fillGaps(values: Column): (number | null)[] {
  const filled = [...values];
  let index = 0;
  while (index < filled.length) {
    if (filled[index] !== null) {
      index += 1;
      continue;
    }
    let end = index;
    while (end < filled.length && filled[end] === null) end += 1;
    const before = filled[index - 1] ?? null;
    const after = filled[end] ?? null;
    for (let at = index; at < end; at += 1) {
      if (before !== null && after !== null && end - index <= MAX_INTERPOLATED_GAP) {
        filled[at] = before + ((after - before) * (at - index + 1)) / (end - index + 1);
      } else if (before !== null && (after === null || at - index < end - at)) {
        filled[at] = before;
      } else {
        filled[at] = after;
      }
    }
    index = end;
  }
  return filled;
}

/** The hours of one pollutant as a column. */
function column(hours: readonly AirHour[], key: Exclude<keyof AirHour, 't'>): Column {
  return hours.map((hour) => hour[key]);
}

/**
 * The planning hours for `today`: 48 from local midnight (fewer if the forecast ends sooner),
 * plus yesterday's as `lead`.
 * @example
 * const planned = toPlanHours(typicalWinterDay(28.6, 77.2, '2026-11-19'), '2026-11-19');
 * planned.ok && planned.value.hours.length; // 48
 */
export function toPlanHours(air: AirSeries, today: string): Result<PlanSeries, AppError> {
  const start = air.hours.findIndex((hour) => hour.t === `${today}T00:00`);
  if (start < 0) {
    return err(
      appError('VALIDATION_FAILED', undefined, 'air series does not start at local midnight today'),
    );
  }
  const from = Math.max(0, start - HOURS_PER_DAY);
  const slice = air.hours.slice(from, start + PLAN_HOURS);
  const usable = slice.slice(start - from).filter((hour) => hour.pm25 !== null).length;
  if (usable < MIN_USABLE_HOURS) {
    return err(appError('VALIDATION_FAILED', undefined, `only ${usable} usable PM2.5 hours`));
  }
  // One fill pass per pollutant column over the whole slice, so the lead hours
  // interpolate across midnight and every engine reads plain numbers afterwards.
  const [pm25, pm10, no2, o3, co, so2] = (['pm25', 'pm10', 'no2', 'o3', 'co', 'so2'] as const).map(
    (key) => fillGaps(column(slice, key)),
  );
  const hours = slice.map((hour, i): SeriesHour => ({
    t: hour.t,
    pm25: pm25?.[i] ?? 0,
    pm10: pm10?.[i] ?? null,
    no2: no2?.[i] ?? null,
    o3: o3?.[i] ?? null,
    co: co?.[i] ?? null,
    so2: so2?.[i] ?? null,
  }));
  return ok({ lead: hours.slice(0, start - from), hours: hours.slice(start - from) });
}
