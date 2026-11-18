/**
 * The two geographic rules the form applies before it keeps a place.
 *
 * Responsibility: round a device location to about a kilometre so an exact address never leaves
 * the phone, and refuse a place outside India (the product runs on the Indian AQI, GRAP and Indian
 * emission factors, and core's INDIA_BOUNDS is the same box the server enforces on every air
 * request). Boundary: pure arithmetic and one message; the form decides when to call them.
 */
import { INDIA_BOUNDS } from '@hawa-ghadi/core/schemas';

/** Two decimals of a degree is about 1.1 km: enough for the air forecast, too coarse to find a home. */
const COORD_SCALE = 100;

export const OUTSIDE_INDIA_MESSAGE =
  'Hawa Ghadi covers India only: its air index, GRAP stages and emission factors are Indian. Search for a place in India.';

/**
 * A coordinate rounded to 2 decimals.
 * @example
 * roundCoord(28.61394); // 28.61
 */
export function roundCoord(value: number): number {
  return Math.round(value * COORD_SCALE) / COORD_SCALE;
}

/**
 * Whether a position lies inside India's bounding box.
 * @example
 * isInIndia(28.61, 77.21); // true (Delhi)
 * isInIndia(51.5, -0.12); // false (London)
 */
export function isInIndia(lat: number, lon: number): boolean {
  return (
    lat >= INDIA_BOUNDS.minLat &&
    lat <= INDIA_BOUNDS.maxLat &&
    lon >= INDIA_BOUNDS.minLon &&
    lon <= INDIA_BOUNDS.maxLon
  );
}
