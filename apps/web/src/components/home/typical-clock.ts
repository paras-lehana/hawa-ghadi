/**
 * The hero's air clock: a city's typical winter day drawn on the plan's own 24-hour dial.
 *
 * Responsibility: run core's typical-day series through the plan's steps (planning hours, no
 * reading, the hourly AQI estimate, the cleanest-window search) and turn the result into dial
 * shapes: a bar per hour in its CPCB colour and taller for more PM2.5, the cleanest two hours on
 * the rail, where the hand rests and where the sun sits on its arc. Boundary: pure; the series is
 * a pattern, not a forecast, and the hero's caption says so.
 */
import { AQI_CATEGORY_STYLE, CITIES, typicalWinterDay } from '@hawa-ghadi/core/domain';
import {
  type WindowSpan,
  calibrate,
  cleanestWindow,
  toHourAir,
  toPlanHours,
} from '@hawa-ghadi/core/engine';
import {
  type AqiCategory,
  HOURS_PER_DAY,
  MINUTES_PER_HOUR,
  minutesOfDay,
} from '@hawa-ghadi/core/schemas';
import {
  DIAL_INNER_RADIUS,
  DIAL_RAIL_RADIUS,
  type DialPoint,
  angleOfMinute,
  arcPath,
  barOuterRadius,
  pointAt,
  sectorPath,
} from '../../lib/plan/dial-geometry';

/** The city whose typical winter day the hero draws; core's cities table holds its position. */
export const TYPICAL_CITY = 'Delhi';
/** Any day will do: the typical day repeats one pattern, and the series only needs a date. */
const PATTERN_DATE = '2026-12-15';
/** The cleanest two hours of the whole day: long enough to plan a walk or a school run around. */
const CLEAN_SPAN: WindowSpan = {
  fromHour: 0,
  toHour: HOURS_PER_DAY,
  minutes: 2 * MINUTES_PER_HOUR,
};
/** The sun travels just outside the tallest bar. */
const SUN_ORBIT_RADIUS = 164;
/** Its arc spans the dial's 06:00 and 18:00 marks: a picture of daylight, not sunrise times. */
const DAYLIGHT_SPAN = [6, 18] as const;
const DEGREES_PER_RADIAN = 180 / Math.PI;

export interface ClockBar {
  readonly hour: number;
  /** The hour's PM2.5 in µg/m³, as the plan's hour table prints it. */
  readonly pm25: number;
  readonly path: string;
  /** The hour's CPCB category colour, from core's one colour table. */
  readonly fill: string;
}

export interface CleanWindow {
  readonly start: string;
  readonly end: string;
  readonly category: AqiCategory;
  readonly arc: string;
}

export interface TypicalClock {
  readonly city: string;
  /** One bar per hour, in the order the hand meets them on its lap from where it rests. */
  readonly bars: readonly ClockBar[];
  readonly window: CleanWindow;
  /** Where the hand rests: degrees clockwise from noon, at the middle of the window. */
  readonly handDegrees: number;
  readonly sun: DialPoint;
  readonly daylightArc: string;
}

/**
 * The air clock of a city's typical winter day, or undefined for a city core does not know.
 * @example
 * typicalClock('Delhi')?.window.start; // '14:00'
 */
export function typicalClock(cityName: string): TypicalClock | undefined {
  const city = CITIES.find((entry) => entry.name === cityName);
  if (city === undefined) return undefined;
  const planned = toPlanHours(typicalWinterDay(city.lat, city.lon, PATTERN_DATE), PATTERN_DATE);
  if (!planned.ok) return undefined;
  const hours = toHourAir(calibrate(planned.value, undefined, PATTERN_DATE)).slice(
    0,
    HOURS_PER_DAY,
  );
  const clean = cleanestWindow(hours, 'today', CLEAN_SPAN);
  if (clean === undefined) return undefined;
  const scale = Math.max(...hours.map((hour) => hour.pm25));
  const from = minutesOfDay(clean.start);
  const to = minutesOfDay(clean.end);
  const middle = (from + to) / 2;
  const bars = hours.map((hour): ClockBar => {
    const start = hour.hour * MINUTES_PER_HOUR;
    const outer = barOuterRadius(hour.pm25, scale);
    return {
      hour: hour.hour,
      pm25: hour.pm25,
      path: sectorPath(start, start + MINUTES_PER_HOUR, DIAL_INNER_RADIUS, outer),
      fill: AQI_CATEGORY_STYLE[hour.category].fill,
    };
  });
  // The lap starts where the hand rests, so the first bar is the one under it.
  const first = Math.floor(middle / MINUTES_PER_HOUR);
  const [dawn, dusk] = DAYLIGHT_SPAN;
  return {
    city: city.name,
    bars: [...bars.slice(first), ...bars.slice(0, first)],
    window: {
      start: clean.start,
      end: clean.end,
      category: clean.category,
      arc: arcPath(from, to, DIAL_RAIL_RADIUS),
    },
    handDegrees: Number((angleOfMinute(middle) * DEGREES_PER_RADIAN).toFixed(1)),
    sun: pointAt(middle, SUN_ORBIT_RADIUS),
    daylightArc: arcPath(dawn * MINUTES_PER_HOUR, dusk * MINUTES_PER_HOUR, SUN_ORBIT_RADIUS),
  };
}

/** The home page's clock, worked out once: the typical day is the same pattern on every visit. */
export const HOME_CLOCK = typicalClock(TYPICAL_CITY);
