/**
 * Air — the hourly series the server hands the engines, and the place-search results.
 *
 * Responsibility: one shape for modelled air data, whatever its source, so the engines never
 * know whether it came from the live forecast or the labelled typical-day fallback.
 * Boundary: shape only; fetching and caching are the server's job.
 */
import { z } from 'zod';
import { localHourSchema } from './common.js';
import { MAX_HOURLY_CONC_UGM3, MAX_LABEL_CHARS, MAX_LINE_CHARS, MAX_SERIES_HOURS } from './limits.js';

/** Pollutants the Indian AQI uses that the forecast provides; all in µg/m³ (CO too: core converts to mg/m³). */
export const POLLUTANTS = ['pm25', 'pm10', 'no2', 'o3', 'co', 'so2'] as const;
export type Pollutant = (typeof POLLUTANTS)[number];

/** A concentration in µg/m³, or null when the forecast has a gap for that hour. */
const concentrationSchema = z.number().min(0).max(MAX_HOURLY_CONC_UGM3).nullable();

export const airHourSchema = z.strictObject({
  t: localHourSchema,
  pm25: concentrationSchema,
  pm10: concentrationSchema,
  no2: concentrationSchema,
  o3: concentrationSchema,
  co: concentrationSchema,
  so2: concentrationSchema,
});
export type AirHour = z.infer<typeof airHourSchema>;

/**
 * `cams-forecast`: Open-Meteo's Copernicus CAMS model. `typical-winter-day`: the labelled offline
 * fallback built from published diurnal patterns, shown only when the forecast cannot be fetched.
 */
export const AIR_SOURCES = ['cams-forecast', 'typical-winter-day'] as const;
export type AirSource = (typeof AIR_SOURCES)[number];

export const airSeriesSchema = z.strictObject({
  source: z.enum(AIR_SOURCES),
  /** IANA timezone of the `t` stamps, e.g. Asia/Kolkata. */
  timezone: z.string().min(1).max(MAX_LABEL_CHARS),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  /**
   * Hourly stamps in order. May start yesterday (`past_days=1`, for 24-hour averages); core
   * `toPlanHours(air, today)` takes the 48 hours from today 00:00.
   */
  hours: z.array(airHourSchema).min(24).max(MAX_SERIES_HOURS),
  /** Licence and credit line the UI shows under every chart. */
  attribution: z.string().min(1).max(MAX_LINE_CHARS),
});
export type AirSeries = z.infer<typeof airSeriesSchema>;

export const placeResultSchema = z.strictObject({
  name: z.string().min(1).max(MAX_LABEL_CHARS),
  region: z.string().max(MAX_LABEL_CHARS).optional(),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type PlaceResult = z.infer<typeof placeResultSchema>;

export const placeResultsSchema = z.strictObject({ results: z.array(placeResultSchema).max(10) });
export type PlaceResults = z.infer<typeof placeResultsSchema>;
