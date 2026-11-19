/**
 * The geographic rules the form applies before it keeps a place.
 *
 * Responsibility: round a device location to about a kilometre so an exact address never leaves
 * the phone, and the words the form shows for a place outside India (the product runs on the
 * Indian AQI, GRAP and Indian emission factors; whether a position is inside is core's
 * `isInsideIndia`, the same check the server applies to every air request). Boundary: pure
 * arithmetic and one message; the form decides when to call them.
 */

/** Two decimals of a degree is about 1.1 km: enough for the air forecast, too coarse to find a home. */
const COORD_SCALE = 100;

export const FORM_OUTSIDE_INDIA_MESSAGE =
  'Hawa Ghadi covers India only: its air index, GRAP stages and emission factors are Indian. Search for a place in India.';

/**
 * A coordinate rounded to 2 decimals.
 * @example
 * roundCoord(28.61394); // 28.61
 */
export function roundCoord(value: number): number {
  return Math.round(value * COORD_SCALE) / COORD_SCALE;
}
