/**
 * Open-Meteo Air Quality client: the live hourly CAMS forecast for one cell.
 *
 * Responsibility: request the six pollutants the Indian AQI uses, validate the reply, keep the
 * place's local yesterday (for 24-hour averages) to tomorrow in the core air contract, and turn an
 * out-of-range value into a gap that core interpolates. Boundary: no caching or fallback
 * (air-service.ts); a typed error instead of a throw.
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
  localDate,
  localHourSchema,
  ok,
} from '@hawa-ghadi/core';
import { z } from 'zod';
import { isTimeZone } from '../time.js';
import { fetchUpstreamReply } from './upstream.js';

/** Open-Meteo's name for each pollutant of the core contract; every value is µg/m³ (CO too: core converts it). */
const UPSTREAM_NAMES = {
  pm25: 'pm2_5',
  pm10: 'pm10',
  no2: 'nitrogen_dioxide',
  o3: 'ozone',
  co: 'carbon_monoxide',
  so2: 'sulphur_dioxide',
} as const;
type Pollutant = keyof typeof UPSTREAM_NAMES;

/**
 * Open-Meteo's "today" can lag the place's local midnight: the same query returned 17 Nov 00:00
 * onwards at 00:18 IST on 19 Nov (the recorded fixture) and 18 Nov 00:00 onwards at 01:39 IST.
 * One past day and three forecast days therefore always hold the place's local yesterday to
 * tomorrow (`forecast_days=2` would end a day early in that gap).
 */
const QUERY = {
  hourly: Object.values(UPSTREAM_NAMES).join(','),
  past_days: 1,
  forecast_days: 3,
  timezone: 'auto',
} as const;

/** Credit line required by Open-Meteo (CC BY 4.0) and by Copernicus for CAMS data. */
export const CAMS_ATTRIBUTION =
  'Air-quality forecast by Open-Meteo.com (CC BY 4.0) from Copernicus Atmosphere Monitoring Service (CAMS) information.';

const values = z.array(z.number().nullable());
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

/** The contract's own concentration bound, so it is never restated here. */
const concentration = airHourSchema.shape.pm25;
/** Core plans from today 00:00, so a reply without a whole day from then is not usable. */
const DAY_HOURS = 24;

/**
 * A value the contract accepts, or a gap for a missing or out-of-range one.
 * @example
 * concentrationOrGap(-5); // null
 */
export function concentrationOrGap(value: number | null | undefined): number | null {
  return concentration.safeParse(value).success ? (value ?? null) : null;
}

/**
 * The hourly columns zipped into hours: each time with the values at its position. Times come
 * from the list being walked, so none is invented; a column cut short leaves gaps.
 */
function zipHours(hourly: Hourly): AirHour[] {
  return hourly.time.map((t, index) => {
    const at = (pollutant: Pollutant): number | null =>
      concentrationOrGap(hourly[UPSTREAM_NAMES[pollutant]][index]);
    return {
      t,
      pm25: at('pm25'),
      pm10: at('pm10'),
      no2: at('no2'),
      o3: at('o3'),
      co: at('co'),
      so2: at('so2'),
    };
  });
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
  const reply = await fetchUpstreamReply({
    fetch: deps.fetch,
    endpoint: deps.url,
    params: { latitude: cell.lat, longitude: cell.lon, ...QUERY },
    schema: replySchema,
    label: 'air',
  });
  if (!reply.ok) return reply;
  const { timezone, hourly } = reply.value;
  const today = localDate(deps.now(), timezone);
  const from = `${addDaysIso(today, -1)}T00:00`;
  const to = `${addDaysIso(today, 1)}T23:00`;
  // The day after tomorrow is dropped; nothing plans or averages over it.
  const hours = zipHours(hourly).filter((hour) => hour.t >= from && hour.t <= to);
  const parsed = airSeriesSchema.safeParse({
    source: 'cams-forecast',
    timezone,
    ...cell,
    hours,
    attribution: CAMS_ATTRIBUTION,
  });
  const usable = hours.filter((hour) => hour.t >= `${today}T00:00`).length >= DAY_HOURS;
  if (parsed.success && usable) return ok(parsed.data);
  return err(appError('UPSTREAM_FAILURE', undefined, 'forecast invalid or not covering today'));
}
