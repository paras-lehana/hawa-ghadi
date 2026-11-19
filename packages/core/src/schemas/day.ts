/**
 * The air of a planned day: AQI categories, an hour, a window of hours and the day's headline.
 *
 * Responsibility: the contract for what the engine says about the air itself (hourly values
 * after calibration, the cleanest and worst stretches, the day summary the explainer is grounded
 * in). Boundary: shape only; `plan.ts` re-exports these and joins them with the decisions,
 * ledgers and indoor plan.
 */
import { z } from 'zod';
import {
  hhmmSchema,
  lineSchema,
  localHourSchema,
  planDaySchema,
  traceIdsSchema,
} from './common.js';
import { POLLUTANTS } from './air.js';
import { MAX_AQI } from './limits.js';

/** CPCB's six AQI categories. */
export const AQI_CATEGORIES = [
  'good',
  'satisfactory',
  'moderate',
  'poor',
  'very-poor',
  'severe',
] as const;
export type AqiCategory = (typeof AQI_CATEGORIES)[number];

export const hourAirSchema = z.strictObject({
  t: localHourSchema,
  day: planDaySchema,
  hour: z.number().int().min(0).max(23),
  /** Modelled PM2.5 after calibration (µg/m³). */
  pm25: z.number().min(0),
  /** The raw model value before calibration: the table shows both, and the dial shows a band between them for faded hours. */
  pm25Model: z.number().min(0),
  /** Hourly estimate on the Indian scale from this hour's PM2.5 and PM10 only (not an official CPCB value; modelled ozone excluded). */
  aqi: z.number().int().min(0).max(MAX_AQI),
  category: z.enum(AQI_CATEGORIES),
  /** Whichever of pm25 and pm10 gives the higher hourly sub-index. */
  dominant: z.enum(POLLUTANTS),
});
export type HourAir = z.infer<typeof hourAirSchema>;

/** A stretch of hours, e.g. the cleanest two hours tomorrow afternoon. */
export const windowSchema = z.strictObject({
  day: planDaySchema,
  start: hhmmSchema,
  end: hhmmSchema,
  meanPm25: z.number().min(0),
  meanAqi: z.number().int().min(0).max(MAX_AQI),
  category: z.enum(AQI_CATEGORIES),
});
export type AirWindow = z.infer<typeof windowSchema>;

/** The headline for one planned day and what to do about it: data the engine computes and the explainer is grounded in. */
export const daySummarySchema = z.strictObject({
  day: planDaySchema,
  /** CPCB-scale estimate from the 24 hours ending 16:00 over PM2.5, PM10, NO2, SO2 and CO; modelled ozone excluded (it over-reads in winter). */
  aqi: z.number().int().min(0).max(MAX_AQI),
  category: z.enum(AQI_CATEGORIES),
  /** The pollutant with the highest sub-index among those counted. */
  dominant: z.enum(POLLUTANTS),
  /** The 24-hour mean PM2.5 the index was built from (µg/m³, calibrated). */
  meanPm25: z.number().min(0),
  headline: lineSchema,
  /** Most important first: windows closed, when to air, who stays in, masks, what the stage restricts. */
  actions: z.array(lineSchema).max(6),
  traceIds: traceIdsSchema,
});
export type DaySummary = z.infer<typeof daySummarySchema>;
