/**
 * Open-Meteo Air Quality client — the live hourly forecast (Copernicus CAMS) for one cell.
 *
 * Responsibility: request the six pollutants the Indian AQI uses, validate the reply with zod,
 * keep the place's local yesterday (for 24-hour averages), today and tomorrow, map Open-Meteo's
 * names to the core air contract and turn an out-of-range value into a gap that core interpolates.
 * Boundary: no caching or fallback (air-service.ts); a typed error instead of a throw.
 */
import {
  type AirHour,
  type AirSeries,
  type Result,
  airHourSchema,
  addDaysIso,
  airSeriesSchema,
  appError,
  err,
  localHourSchema,
  ok,
} from '@hawa-ghadi/core';
import { z } from 'zod';
import { isTimeZone, localDate } from '../time.js';
import { fetchUpstreamJson } from './upstream.js';

/**
 * Open-Meteo's "today" can lag the place's local midnight: the same query returned 17 Nov 00:00
 * onwards at 00:18 IST on 19 Nov (the recorded fixture) and 18 Nov 00:00 onwards at 01:39 IST.
 * One past day and three forecast days therefore always hold the place's local yesterday to
 * tomorrow (`forecast_days=2` would end a day early in that gap).
 */
const QUERY = {
  hourly: 'pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide',
  past_days: '1',
  forecast_days: '3',
  timezone: 'auto',
} as const;

/** Credit line required by Open-Meteo (CC BY 4.0) and by Copernicus for CAMS data. */
const ATTRIBUTION =
  'Air-quality forecast by Open-Meteo.com (CC BY 4.0) from Copernicus Atmosphere Monitoring Service (CAMS) information.';

const values = z.array(z.number().nullable());
/** Open-Meteo's names; every value is µg/m³ (carbon monoxide too: core converts it). */
const replySchema = z.object({
  timezone: z.string().refine(isTimeZone),
  hourly: z.object({
    time: z.array(localHourSchema),
    pm2_5: values,
    pm10: values,
    nitrogen_dioxide: values,
    ozone: values,
    carbon_monoxide: values,
    sulphur_dioxide: values,
  }),
});
type Hourly = z.infer<typeof replySchema>['hourly'];

// Efficiency: the contract's own concentration bound, so it is never restated here.
const concentration = airHourSchema.shape.pm25;
/** Core plans from today 00:00, so a reply without a whole day from then is not usable. */
const DAY_HOURS = 24;

/** One hour in the core shape; a missing or out-of-range value becomes a gap. */
function toHour(hourly: Hourly, index: number): AirHour {
  const at = (field: Exclude<keyof Hourly, 'time'>): number | null => {
    const value = hourly[field][index];
    return concentration.safeParse(value).success ? (value ?? null) : null;
  };
  return {
    t: hourly.time[index] ?? '',
    pm25: at('pm2_5'),
    pm10: at('pm10'),
    no2: at('nitrogen_dioxide'),
    o3: at('ozone'),
    co: at('carbon_monoxide'),
    so2: at('sulphur_dioxide'),
  };
}

/**
 * The forecast for one cell from the place's local yesterday 00:00 to tomorrow 23:00.
 * @example
 * const series = await fetchCamsSeries({ fetch, url, now: Date.now }, { lat: 28.6, lon: 77.2 });
 */
export async function fetchCamsSeries(
  deps: { readonly fetch: typeof fetch; readonly url: string; readonly now: () => number },
  cell: { readonly lat: number; readonly lon: number },
): Promise<Result<AirSeries>> {
  const url = new URL(deps.url);
  const params = { latitude: String(cell.lat), longitude: String(cell.lon), ...QUERY };
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, value));
  const body = await fetchUpstreamJson(deps.fetch, url);
  if (!body.ok) return body;
  const reply = replySchema.safeParse(body.value);
  if (!reply.success) return err(appError('UPSTREAM_FAILURE', undefined, 'air reply invalid'));
  const { timezone, hourly } = reply.data;
  const today = localDate(deps.now(), timezone);
  const [from, to] = [`${addDaysIso(today, -1)}T00:00`, `${addDaysIso(today, 1)}T23:00`];
  // Efficiency: the day after tomorrow is dropped; nothing plans or averages over it.
  const hours = hourly.time.flatMap((t, i) => (t >= from && t <= to ? [toHour(hourly, i)] : []));
  const usable = hours.filter((hour) => hour.t >= `${today}T00:00`).length >= DAY_HOURS;
  const series = { source: 'cams-forecast', timezone, ...cell, hours, attribution: ATTRIBUTION };
  const parsed = airSeriesSchema.safeParse(series);
  if (parsed.success && usable) return ok(parsed.data);
  return err(appError('UPSTREAM_FAILURE', undefined, 'forecast invalid or not covering today'));
}
