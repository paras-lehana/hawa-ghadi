/**
 * The Indian AQI from concentrations: sub-indices, the overall index, categories and the daily index.
 *
 * Responsibility: CPCB's method (linear interpolation inside each pollutant's band, overall = the
 * highest sub-index) applied to model concentrations. The hourly value is a PM2.5/PM10 estimate,
 * because modelled ozone over-reads in winter; the daily index covers the 24 hours ending 16:00
 * (CPCB's bulletin hour). Boundary: pure arithmetic over the domain table; whoever shows a value
 * labels it an estimate.
 */
import { BULLETIN_HOUR, CO_AVERAGE_HOURS, MIN_AVERAGE_HOURS } from '../domain/air/calibration.js';
import { type BandEdges, NAQI_INDEX_UPPER, NAQI_UPPER } from '../domain/air/naqi.js';
import { MG_PER_UG } from '../domain/units.js';
import { POLLUTANTS, type Pollutant } from '../schemas/air.js';
import { HOURS_PER_DAY } from '../schemas/common.js';
import { AQI_CATEGORIES, type AqiCategory } from '../schemas/plan.js';
import type { SeriesHour } from './series.js';

export type Concentrations = Partial<Record<Pollutant, number>>;

export interface AqiResult {
  readonly aqi: number;
  readonly category: AqiCategory;
  /** The pollutant with the highest sub-index among those given. */
  readonly dominant: Pollutant;
}

/** The pollutants CPCB averages over 24 hours; CO takes an 8-hour mean and modelled ozone is left out. */
const DAILY_MEAN_POLLUTANTS = POLLUTANTS.filter(
  (pollutant) => pollutant !== 'o3' && pollutant !== 'co',
);

/**
 * Maps a value from one scale to the other through the band edges: both scales start at 0, so a
 * value a third of the way through a band in `from` lands a third of the way through it in `to`.
 * The result is never below 0 and holds at the last edge of `to` above the top of the scale.
 */
function acrossBands(value: number, from: BandEdges, to: BandEdges): number {
  let lowFrom = 0;
  let lowTo = 0;
  for (const [band, upperFrom] of from.entries()) {
    const upperTo = to[band] ?? lowTo;
    if (value <= upperFrom) {
      const share = (value - lowFrom) / (upperFrom - lowFrom);
      return Math.max(0, lowTo + (upperTo - lowTo) * share);
    }
    lowFrom = upperFrom;
    lowTo = upperTo;
  }
  return lowTo;
}

/**
 * The CPCB category of an index value.
 * @example
 * categoryOf(245); // 'poor'
 */
export function categoryOf(aqi: number): AqiCategory {
  // Above 500 no band matches (-1): the index is still severe.
  return AQI_CATEGORIES[NAQI_INDEX_UPPER.findIndex((upper) => aqi <= upper)] ?? 'severe';
}

/**
 * Sub-index of one pollutant, capped at 500. Takes the unit the forecast uses, µg/m³, CO included.
 * @example
 * subIndex('pm25', 90); // 200
 * subIndex('pm25', 105); // 250 (halfway through Poor, 90 to 120)
 */
export function subIndex(pollutant: Pollutant, value: number): number {
  const concentration = pollutant === 'co' ? value * MG_PER_UG : value;
  return acrossBands(concentration, NAQI_UPPER[pollutant], NAQI_INDEX_UPPER);
}

/**
 * The 24-hour PM2.5 concentration (µg/m³) an index value corresponds to: `subIndex('pm25', ·)` run
 * backwards, which turns a station's AQI into a level to calibrate against.
 * @example
 * pm25ForAqi(200); // 90
 */
export function pm25ForAqi(aqi: number): number {
  return acrossBands(aqi, NAQI_INDEX_UPPER, NAQI_UPPER.pm25);
}

/**
 * The overall index (the maximum sub-index), its category and top pollutant; undefined without
 * PM2.5 or PM10, because CPCB does not publish an index without a particulate.
 * @example
 * aqiFromConcentrations({ pm25: 90, pm10: 80 }); // { aqi: 200, category: 'moderate', dominant: 'pm25' }
 */
export function aqiFromConcentrations(concentrations: Concentrations): AqiResult | undefined {
  if (concentrations.pm25 === undefined && concentrations.pm10 === undefined) return undefined;
  let best: { pollutant: Pollutant; index: number } | undefined;
  for (const pollutant of POLLUTANTS) {
    const value = concentrations[pollutant];
    if (value === undefined) continue;
    const index = subIndex(pollutant, value);
    if (best === undefined || index > best.index) best = { pollutant, index };
  }
  if (best === undefined) return undefined;
  const aqi = Math.round(best.index);
  return { aqi, category: categoryOf(aqi), dominant: best.pollutant };
}

/**
 * The hourly estimate from PM2.5 and PM10 only (the larger sub-index), so a modelled ozone peak
 * never names an hour of the air clock or a cell of the air map.
 * @example
 * particulateEstimate(90, 80); // { aqi: 200, category: 'moderate', dominant: 'pm25' }
 * particulateEstimate(40, null).dominant; // 'pm25'
 */
export function particulateEstimate(pm25: number, pm10: number | null): AqiResult {
  const index = aqiFromConcentrations(pm10 === null ? { pm25 } : { pm25, pm10 });
  return index ?? { aqi: 0, category: 'good', dominant: 'pm25' };
}

/** Mean of the present values, or undefined when fewer than `needed` are present. */
function meanOfAtLeast(values: readonly (number | null)[], needed: number): number | undefined {
  const present = values.filter((value): value is number => value !== null);
  if (present.length === 0 || present.length < needed) return undefined;
  return present.reduce((sum, value) => sum + value, 0) / present.length;
}

/**
 * The daily index for a window of hours ending at the bulletin hour. A window shorter than 16 hours
 * (a forecast that starts late) uses what it has.
 * @example
 * dailyAqi(windowOf24Hours)?.category; // 'poor'
 */
export function dailyAqi(window: readonly SeriesHour[]): AqiResult | undefined {
  const needed = Math.min(MIN_AVERAGE_HOURS, window.length);
  const concentrations: Concentrations = {};
  for (const key of DAILY_MEAN_POLLUTANTS) {
    const mean = meanOfAtLeast(
      window.map((hour) => hour[key]),
      needed,
    );
    if (mean !== undefined) concentrations[key] = mean;
  }
  const co = meanOfAtLeast(
    window.slice(-CO_AVERAGE_HOURS).map((hour) => hour.co),
    1,
  );
  if (co !== undefined) concentrations.co = co;
  return aqiFromConcentrations(concentrations);
}

/** Index of the last hour of a day's bulletin window, counted from today 00:00 (16:00 today is 16). */
export function bulletinIndex(dayIndex: number): number {
  return dayIndex * HOURS_PER_DAY + BULLETIN_HOUR;
}
