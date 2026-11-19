/**
 * The plan's hourly air and each day's headline index.
 *
 * Responsibility: turn the calibrated planning hours into `HourAir` rows (calibrated PM2.5 beside
 * the raw model value, the hourly estimate on the CPCB scale from PM2.5 and PM10 only) and compute
 * each planned day's index from the 24 hours ending 16:00, as CPCB's bulletin does, over PM2.5,
 * PM10, NO2, SO2 and CO with modelled ozone left out. Boundary: pure; the hourly "AQI" is an
 * estimate and is labelled so wherever it is shown.
 */
import { PLAN_DAYS, type PlanDay } from '../../schemas/common.js';
import { HOURS_PER_DAY } from '../../dates.js';
import { MIN_AVERAGE_HOURS } from '../../domain/air/calibration.js';
import { roundTo } from '../../format.js';
import type { HourAir } from '../../schemas/plan.js';
import { aqiFromConcentrations, bulletinIndex, dailyAqi, type AqiResult } from '../aqi.js';
import type { CalHour, Calibrated } from '../calibrate.js';

/** One decimal is what the table prints, and what every later mean is taken over. */
const DECIMALS = 1;

/** A planned day's index with the 24-hour mean PM2.5 it was built from. */
export interface DayAqi extends AqiResult {
  readonly day: PlanDay;
  readonly meanPm25: number;
}

/** The hourly estimate for one hour: PM2.5 and PM10 only, so a modelled ozone peak never names the day. */
function hourlyEstimate(hour: CalHour): AqiResult {
  const index = aqiFromConcentrations({
    pm25: hour.pm25,
    ...(hour.pm10 === null ? {} : { pm10: hour.pm10 }),
  });
  return index ?? { aqi: 0, category: 'good', dominant: 'pm25' };
}

/**
 * The plan hours as the contract has them, values rounded the way the screen prints them.
 * @example
 * toHourAir(calibrated)[7]; // { t: '2026-11-19T07:00', day: 'today', hour: 7, pm25: 118.4, pm25Model: 61.2, aqi: 262, … }
 */
export function toHourAir(calibrated: Calibrated): HourAir[] {
  return calibrated.hours.map((hour, index) => {
    const estimate = hourlyEstimate(hour);
    return {
      t: hour.t,
      day: PLAN_DAYS[Math.floor(index / HOURS_PER_DAY)] ?? 'tomorrow',
      hour: index % HOURS_PER_DAY,
      pm25: roundTo(hour.pm25, DECIMALS),
      pm25Model: roundTo(hour.pm25Model, DECIMALS),
      aqi: estimate.aqi,
      category: estimate.category,
      dominant: estimate.dominant,
    };
  });
}

/**
 * The days the forecast covers well enough to plan: tomorrow needs its first 16 hours (CPCB's data
 * sufficiency rule), so a short forecast plans today alone rather than guessing tomorrow.
 * @example
 * plannedDays(48); // ['today', 'tomorrow']
 */
export function plannedDays(hourCount: number): PlanDay[] {
  return PLAN_DAYS.filter((_day, index) => hourCount >= index * HOURS_PER_DAY + MIN_AVERAGE_HOURS);
}

/**
 * Each planned day's index (24 hours ending 16:00; yesterday's hours come from the series' lead).
 * @example
 * dayAqis(calibrated, ['today', 'tomorrow']).map((d) => d.category); // ['poor', 'moderate']
 */
export function dayAqis(calibrated: Calibrated, days: readonly PlanDay[]): DayAqi[] {
  // Efficiency: one concatenation, then each day is a slice of it.
  const all = [...calibrated.lead, ...calibrated.hours];
  return days.flatMap((day, index) => {
    const end = calibrated.lead.length + bulletinIndex(index);
    const window = all.slice(Math.max(0, end - HOURS_PER_DAY + 1), end + 1);
    const result = dailyAqi(window);
    if (result === undefined) return [];
    const meanPm25 = window.reduce((sum, hour) => sum + hour.pm25, 0) / window.length;
    return [{ day, ...result, meanPm25: roundTo(meanPm25, DECIMALS) }];
  });
}
