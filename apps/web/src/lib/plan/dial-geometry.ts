/**
 * The 24-hour dial's geometry: minutes to angles, points and SVG path data.
 *
 * Responsibility: pure polar maths for the air clock. Noon sits at the top and midnight at the
 * bottom (the day's sky: sunrise on the left, sunset on the right), and time runs clockwise.
 * Boundary: numbers and `d` strings only; colours, text and markup belong to the components, so
 * the SVG needs no inline style (CSP) and the geometry is testable without a DOM.
 */
import { MINUTES_PER_DAY } from '@hawa-ghadi/core/schemas';

/** The SVG's own coordinate system: a square the page scales to the column. */
export const DIAL_SIZE = 360;
export const DIAL_CENTRE = DIAL_SIZE / 2;
/** Bars grow from the inner ring outwards; the outing track runs just outside the tallest bar. */
export const DIAL_INNER_RADIUS = 84;
export const DIAL_OUTER_RADIUS = 148;
export const DIAL_TRACK_RADIUS = 162;
/** The window rail sits just inside the bars; the hour labels sit inside the rail. */
export const DIAL_RAIL_RADIUS = 76;
export const DIAL_LABEL_RADIUS = 60;
/** A bar is never thinner than this (SVG units), so the cleanest hour is still a visible shape. */
const MIN_BAR_HEIGHT = 3;
/** Beyond half a turn an SVG arc needs its large-arc flag. */
const HALF_DAY = MINUTES_PER_DAY / 2;
const COORDINATE_DIGITS = 2;

export interface DialPoint {
  readonly x: number;
  readonly y: number;
}

/**
 * The angle of a minute of the day, in radians clockwise from the top (noon at 0).
 * @example
 * angleOfMinute(720); // 0
 */
export function angleOfMinute(minute: number): number {
  return (minute / MINUTES_PER_DAY) * 2 * Math.PI - Math.PI;
}

/**
 * The point at a minute of the day on a circle around the dial's centre.
 * @example
 * pointAt(720, 100); // { x: 180, y: 80 } (noon, straight up)
 */
export function pointAt(minute: number, radius: number): DialPoint {
  const angle = angleOfMinute(minute);
  return {
    x: Number((DIAL_CENTRE + radius * Math.sin(angle)).toFixed(COORDINATE_DIGITS)),
    y: Number((DIAL_CENTRE - radius * Math.cos(angle)).toFixed(COORDINATE_DIGITS)),
  };
}

function fix(point: DialPoint): string {
  return `${point.x} ${point.y}`;
}

/**
 * The outline of a ring segment between two minutes and two radii (one hour's bar).
 * @example
 * sectorPath(0, 60, 70, 120); // 'M … A … L … A … Z'
 */
export function sectorPath(
  fromMinute: number,
  toMinute: number,
  innerRadius: number,
  outerRadius: number,
): string {
  const large = toMinute - fromMinute > HALF_DAY ? 1 : 0;
  return [
    `M ${fix(pointAt(fromMinute, innerRadius))}`,
    `L ${fix(pointAt(fromMinute, outerRadius))}`,
    `A ${outerRadius} ${outerRadius} 0 ${large} 1 ${fix(pointAt(toMinute, outerRadius))}`,
    `L ${fix(pointAt(toMinute, innerRadius))}`,
    `A ${innerRadius} ${innerRadius} 0 ${large} 0 ${fix(pointAt(fromMinute, innerRadius))}`,
    'Z',
  ].join(' ');
}

/**
 * An open arc along one circle between two minutes (an outing on the track, a window on the rail).
 * @example
 * arcPath(420, 480, 160); // 'M … A …'
 */
export function arcPath(fromMinute: number, toMinute: number, radius: number): string {
  const [start, end] = fromMinute <= toMinute ? [fromMinute, toMinute] : [toMinute, fromMinute];
  const large = end - start > HALF_DAY ? 1 : 0;
  return `M ${fix(pointAt(start, radius))} A ${radius} ${radius} 0 ${large} 1 ${fix(pointAt(end, radius))}`;
}

/**
 * The outer radius of a bar for a PM2.5 value on a shared scale: taller means dirtier, a second cue
 * beside the colour so the dial never relies on colour alone.
 * @example
 * barOuterRadius(150, 300); // halfway between the inner and outer radius
 */
export function barOuterRadius(pm25: number, scaleMax: number): number {
  const share = scaleMax > 0 ? Math.min(Math.max(pm25 / scaleMax, 0), 1) : 0;
  const height = Math.max((DIAL_OUTER_RADIUS - DIAL_INNER_RADIUS) * share, MIN_BAR_HEIGHT);
  return DIAL_INNER_RADIUS + height;
}
