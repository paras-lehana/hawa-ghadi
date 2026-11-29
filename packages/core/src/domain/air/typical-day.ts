/**
 * The labelled offline air series: a typical winter day for the region, not a forecast.
 *
 * Responsibility: when the forecast cannot be fetched, the server hands the engines this series
 * (source `typical-winter-day`) so the plan still works and says so. The shape is the winter
 * diurnal cycle seen at the Delhi supersite (peaks 07:00-09:00 and 21:00-23:00, lowest 14:00-16:00,
 * about 2.4 times between them; Gani et al. 2019); the level per region is the November mean of
 * the CAMS model against stations (CREA snapshot, rounded). Boundary: a table and one builder;
 * grade D for the levels, B for the shape. Mumbai-type coastal days break the shape, which is
 * why the engines still pick windows from whatever series they are given.
 */
import { INDIA_TIME_ZONE, addDaysIso, hourStamp } from '../../dates.js';
import { roundTo } from '../../format.js';
import type { AirSeries } from '../../schemas/air.js';
import { HOURS_PER_DAY } from '../../schemas/common.js';
import { regionOf, type Region } from './cities.js';

/** Relative winter PM2.5 by local hour 00-23 before normalising to a mean of 1. */
const DIURNAL_SHAPE: readonly number[] = [
  1.2, 1.15, 1.1, 1.05, 1.05, 1.1, 1.2, 1.35, 1.35, 1.2, 1.0, 0.85, 0.72, 0.65, 0.6, 0.58, 0.62,
  0.78, 1.0, 1.15, 1.28, 1.38, 1.4, 1.3,
];

/** Typical November daily-mean PM2.5 of the model cell per region (µg/m³): Delhi 102, Kolkata 99, Mumbai 54, Chennai 28. */
const REGION_LEVEL_UGM3: Readonly<Record<Region, number>> = {
  ncr: 100,
  igp: 90,
  east: 95,
  west: 55,
  south: 30,
};

/** Coarse particles in a typical winter model day: PM10 is a quarter above PM2.5 (grade D). */
const PM10_PER_PM25 = 1.25;
/** Gases hold at typical winter urban values (µg/m³; CO is 1.3 mg/m³ as in the Delhi sample). */
const TYPICAL_GASES = { no2: 45, o3: 40, co: 1300, so2: 20 } as const;
const DAYS = 2;

const SHAPE_MEAN = DIURNAL_SHAPE.reduce((sum, value) => sum + value, 0) / DIURNAL_SHAPE.length;

const TYPICAL_DAY_ATTRIBUTION =
  'Typical winter-day pattern (Delhi supersite daily cycle, model-scale level for the region). A pattern, not a forecast.';

/**
 * A 48-hour series for the position, shaped like a typical winter day.
 * @example
 * typicalWinterDay(28.6, 77.2, '2026-11-19').hours.length; // 48
 */
export function typicalWinterDay(lat: number, lon: number, today: string): AirSeries {
  const level = REGION_LEVEL_UGM3[regionOf(lat, lon)];
  const hours = Array.from({ length: HOURS_PER_DAY * DAYS }, (_unused, index) => {
    const hour = index % HOURS_PER_DAY;
    const pm25 = roundTo((level * (DIURNAL_SHAPE[hour] ?? SHAPE_MEAN)) / SHAPE_MEAN, 1);
    return {
      t: hourStamp(addDaysIso(today, Math.floor(index / HOURS_PER_DAY)), hour),
      pm25,
      pm10: roundTo(pm25 * PM10_PER_PM25, 1),
      ...TYPICAL_GASES,
    };
  });
  return {
    source: 'typical-winter-day',
    timezone: INDIA_TIME_ZONE,
    lat,
    lon,
    hours,
    attribution: TYPICAL_DAY_ATTRIBUTION,
  };
}
