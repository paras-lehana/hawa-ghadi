/**
 * The Indian AQI from concentrations: sub-indices, the overall index, categories and the
 * 24-hour daily index.
 *
 * Responsibility: CPCB's method (linear interpolation inside each pollutant's band, overall =
 * the highest sub-index) applied to model concentrations. The hourly value is a PM2.5/PM10
 * estimate, because modelled ozone over-reads in winter and would name O3 the top pollutant
 * where Delhi's official index is PM-driven; the daily index covers the 24 hours ending 16:00
 * (CPCB's bulletin hour) over PM2.5, PM10, NO2, SO2 and CO (8 h). Boundary: pure arithmetic over
 * the domain table; every value is labelled an estimate by whoever shows it.
 */
import { BULLETIN_HOUR, CO_AVERAGE_HOURS, MIN_AVERAGE_HOURS } from '../domain/air/calibration.js';
import { NAQI_INDEX_UPPER, NAQI_UPPER } from '../domain/air/naqi.js';
import { MG_PER_UG } from '../domain/units.js';
import { POLLUTANTS, type Pollutant } from '../schemas/air.js';
import { HOURS_PER_DAY } from '../schemas/common.js';
import { MAX_AQI } from '../schemas/limits.js';
import { AQI_CATEGORIES, type AqiCategory } from '../schemas/plan.js';
import type { SeriesHour } from './series.js';

export type Concentrations = Partial<Record<Pollutant, number>>;

export interface AqiResult {
  readonly aqi: number;
  readonly category: AqiCategory;
  /** The pollutant with the highest sub-index among those given. */
  readonly dominant: Pollutant;
}

/**
 * The CPCB category of an index value.
 * @example
 * categoryOf(245); // 'poor'
 */
export function categoryOf(aqi: number): AqiCategory {
  const band = NAQI_INDEX_UPPER.findIndex((upper) => aqi <= upper);
  return AQI_CATEGORIES[band < 0 ? AQI_CATEGORIES.length - 1 : band] ?? 'severe';
}

/**
 * Sub-index of one pollutant by linear interpolation between the band edges (the upper bound of
 * the previous band is the lower edge); capped at 500. Takes the unit the forecast uses, µg/m³,
 * CO included.
 * @example
 * subIndex('pm25', 90); // 200
 * subIndex('pm25', 105); // 250 (halfway through Poor, 90 to 120)
 */
export function subIndex(pollutant: Pollutant, value: number): number {
  const concentration = pollutant === 'co' ? value * MG_PER_UG : value;
  const uppers = NAQI_UPPER[pollutant];
  let lowConcentration = 0;
  let lowIndex = 0;
  for (const [band, upperIndex] of NAQI_INDEX_UPPER.entries()) {
    const upperConcentration = uppers[band] ?? Number.POSITIVE_INFINITY;
    if (concentration <= upperConcentration) {
      const share = (concentration - lowConcentration) / (upperConcentration - lowConcentration);
      return Math.max(0, lowIndex + (upperIndex - lowIndex) * share);
    }
    lowConcentration = upperConcentration;
    lowIndex = upperIndex;
  }
  return MAX_AQI;
}

/**
 * The PM2.5 concentration (µg/m³, 24-hour) an index value corresponds to: `subIndex('pm25', ·)`
 * run backwards, used to turn a station's AQI into a level to calibrate against.
 * @example
 * pm25ForAqi(200); // 90
 */
export function pm25ForAqi(aqi: number): number {
  const uppers = NAQI_UPPER.pm25;
  let lowConcentration = 0;
  let lowIndex = 0;
  for (const [band, upperIndex] of NAQI_INDEX_UPPER.entries()) {
    const upperConcentration = uppers[band] ?? lowConcentration;
    if (aqi <= upperIndex) {
      const share = (aqi - lowIndex) / (upperIndex - lowIndex);
      return Math.max(0, lowConcentration + (upperConcentration - lowConcentration) * share);
    }
    lowConcentration = upperConcentration;
    lowIndex = upperIndex;
  }
  return lowConcentration;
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

/** Mean of the present values, or undefined when fewer than `needed` are present. */
function meanOfAtLeast(values: readonly (number | null)[], needed: number): number | undefined {
  const present = values.filter((value): value is number => value !== null);
  if (present.length === 0 || present.length < needed) return undefined;
  return present.reduce((sum, value) => sum + value, 0) / present.length;
}

/**
 * The daily index for a window of hours ending at the bulletin hour: 24-hour means of PM2.5,
 * PM10, NO2 and SO2, and the 8-hour mean of CO; ozone is left out. A window shorter than 16 hours
 * (a forecast that starts late) uses what it has.
 * @example
 * dailyAqi(windowOf24Hours)?.category; // 'poor'
 */
export function dailyAqi(window: readonly SeriesHour[]): AqiResult | undefined {
  const needed = Math.min(MIN_AVERAGE_HOURS, window.length);
  const concentrations: Concentrations = {};
  for (const key of ['pm25', 'pm10', 'no2', 'so2'] as const) {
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
