/**
 * Local truth: rescale the forecast's level to a reading the family trusts.
 *
 * Responsibility: the model keeps its hourly shape and takes the family's level. The reading
 * (an outdoor PM2.5 value, or a CPCB-station AQI inverted to a 24-hour PM2.5) is divided by the
 * model's mean of the three hours around it, the ratio is clamped to [0.5, 4], held at full
 * strength to six hours after the reading and then faded with a 12-hour half-life, and applied to
 * PM2.5 and PM10 (never the gases). The raw model value stays beside the calibrated one. A reading
 * from another day, a model below 5 µg/m³ or too few hours for an AQI reading leaves the forecast
 * untouched and says why. Boundary: pure; constants and reasons in the domain (research 01 section 3.2).
 */
import {
  CAL_HALF_LIFE_HOURS,
  CAL_HOLD_HOURS,
  CAL_MODEL_FLOOR_UGM3,
  CAL_RATIO_MAX,
  CAL_RATIO_MIN,
  CAL_WINDOW_HOURS,
  MIN_AVERAGE_HOURS,
} from '../domain/air/calibration.js';
import { ESTIMATE_NOTE } from '../domain/copy.js';
import { clockOf } from '../dates.js';
import { roundTo } from '../format.js';
import { MINUTES_PER_DAY, MINUTES_PER_HOUR, minutesOfDay } from '../schemas/common.js';
import type { Reading } from '../schemas/household.js';
import { pm25ForAqi } from './aqi.js';
import type { PlanSeries, SeriesHour } from './series.js';

/** A planning hour with the model's PM2.5 kept beside the calibrated one. */
export interface CalHour extends SeriesHour {
  readonly pm25Model: number;
}

export interface Calibration {
  readonly applied: boolean;
  readonly factor: number;
  readonly note: string;
}

export interface Calibrated {
  readonly lead: readonly CalHour[];
  readonly hours: readonly CalHour[];
  readonly calibration: Calibration;
}

const SOURCE_LABEL = {
  'cpcb-station': 'CPCB station',
  'outdoor-monitor': 'outdoor monitor',
} as const;
const NO_READING =
  'Forecast model values, not adjusted. Add a reading from an outdoor monitor or a CPCB station to match your area.';

function untouched(series: PlanSeries, note: string): Calibrated {
  const keep = (hour: SeriesHour): CalHour => ({ ...hour, pm25Model: hour.pm25 });
  return {
    lead: series.lead.map(keep),
    hours: series.hours.map(keep),
    calibration: { applied: false, factor: 1, note },
  };
}

function meanPm25(hours: readonly SeriesHour[]): number {
  return hours.reduce((sum, hour) => sum + hour.pm25, 0) / hours.length;
}

/** `HH:MM`, or `HH:MM tomorrow` past midnight. */
function clockAfter(minutes: number): string {
  return minutes >= MINUTES_PER_DAY
    ? `${clockOf(minutes - MINUTES_PER_DAY)} tomorrow`
    : clockOf(minutes);
}

/** The model level to compare the reading with, or undefined when the forecast cannot supply one. */
function modelLevel(series: PlanSeries, reading: Reading, hourIndex: number): number | undefined {
  if (reading.kind === 'pm25') {
    const half = Math.floor(CAL_WINDOW_HOURS / 2);
    return meanPm25(series.hours.slice(Math.max(0, hourIndex - half), hourIndex + half + 1));
  }
  const all = [...series.lead, ...series.hours];
  const end = series.lead.length + hourIndex + 1;
  const window = all.slice(Math.max(0, end - MINUTES_PER_DAY / MINUTES_PER_HOUR), end);
  return window.length < MIN_AVERAGE_HOURS ? undefined : meanPm25(window);
}

/**
 * Applies a reading to the series (or explains why it did not).
 * @example
 * const result = calibrate(planSeries, { kind: 'pm25', value: 150, date: today, at: '07:30', source: 'cpcb-station' }, today);
 * result.calibration.note; // 'Adjusted to your reading: model × 1.6 from PM2.5 150 µg/m³ at 07:30 (CPCB station). …'
 */
export function calibrate(
  series: PlanSeries,
  reading: Reading | undefined,
  today: string,
): Calibrated {
  if (reading === undefined) return untouched(series, NO_READING);
  if (reading.date !== today) {
    return untouched(
      series,
      'Your reading is from another day, so it was not used. Enter today’s reading to adjust the forecast.',
    );
  }
  const readingMin = minutesOfDay(reading.at);
  const hourIndex = Math.min(series.hours.length - 1, Math.round(readingMin / MINUTES_PER_HOUR));
  const model = modelLevel(series, reading, hourIndex);
  if (model === undefined)
    return untouched(
      series,
      'The forecast is too short to compare with an AQI reading, so it was not used.',
    );
  if (model < CAL_MODEL_FLOOR_UGM3) {
    return untouched(
      series,
      `The model reads under ${CAL_MODEL_FLOOR_UGM3} µg/m³ there, too low to scale, so your reading was not used.`,
    );
  }
  const level = reading.kind === 'pm25' ? reading.value : pm25ForAqi(reading.value);
  const raw = level / model;
  const ratio = Math.min(CAL_RATIO_MAX, Math.max(CAL_RATIO_MIN, raw));
  const holdEnd = readingMin + CAL_HOLD_HOURS * MINUTES_PER_HOUR;
  // Efficiency: one weight per hour, applied to PM2.5 and PM10 in the same pass.
  const weight = (minutes: number): number =>
    minutes <= holdEnd
      ? 1
      : 0.5 ** ((minutes - holdEnd) / (CAL_HALF_LIFE_HOURS * MINUTES_PER_HOUR));
  const scale = (hour: SeriesHour, minutes: number): CalHour => {
    const factor = 1 + (ratio - 1) * weight(minutes);
    return {
      ...hour,
      pm25Model: hour.pm25,
      pm25: hour.pm25 * factor,
      pm10: hour.pm10 === null ? null : hour.pm10 * factor,
    };
  };
  const what =
    reading.kind === 'pm25'
      ? `PM2.5 ${reading.value} µg/m³`
      : `AQI ${reading.value} (about PM2.5 ${Math.round(level)} µg/m³ over 24 h, assuming PM2.5 was the main pollutant)`;
  const limited =
    raw === ratio ? '' : ` Limited to the ${CAL_RATIO_MIN} to ${CAL_RATIO_MAX} range.`;
  const note = `Adjusted to your reading: model × ${roundTo(ratio, 1)} from ${what} at ${reading.at} (${SOURCE_LABEL[reading.source]}). Full strength until ${clockAfter(holdEnd)}, fading after.${limited} ${ESTIMATE_NOTE}`;
  return {
    lead: series.lead.map((hour) => scale(hour, -MINUTES_PER_HOUR)),
    hours: series.hours.map((hour, index) => scale(hour, index * MINUTES_PER_HOUR)),
    calibration: { applied: true, factor: roundTo(ratio, 2), note },
  };
}
