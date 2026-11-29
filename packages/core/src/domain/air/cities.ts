/**
 * Indian cities the product knows: region (for the typical-day fallback) and metro service
 * (for metro swaps), plus the India bounds test.
 *
 * Responsibility: one table of cities with coordinates, a nearest-city lookup and the two
 * questions the engines ask of a position: which air region is it in, and is there a metro
 * within reach. Boundary: data and small geometry; metro service is as of 2026 (grade D, kept
 * to lines that carry passengers), regions follow the Indo-Gangetic / coastal split of the
 * CAMS bias evidence in research 01.
 */
import { INDIA_BOUNDS } from '../../schemas/limits.js';

export const REGIONS = ['ncr', 'igp', 'east', 'west', 'south'] as const;
export type Region = (typeof REGIONS)[number];

export interface City {
  readonly name: string;
  readonly region: Region;
  readonly lat: number;
  readonly lon: number;
  readonly metro: boolean;
}

export const CITIES: readonly City[] = [
  { name: 'Delhi', region: 'ncr', lat: 28.61, lon: 77.21, metro: true },
  { name: 'Noida', region: 'ncr', lat: 28.54, lon: 77.39, metro: true },
  { name: 'Gurugram', region: 'ncr', lat: 28.46, lon: 77.03, metro: true },
  { name: 'Faridabad', region: 'ncr', lat: 28.41, lon: 77.31, metro: true },
  { name: 'Ghaziabad', region: 'ncr', lat: 28.67, lon: 77.44, metro: true },
  { name: 'Lucknow', region: 'igp', lat: 26.85, lon: 80.95, metro: true },
  { name: 'Kanpur', region: 'igp', lat: 26.45, lon: 80.33, metro: true },
  { name: 'Agra', region: 'igp', lat: 27.18, lon: 78.02, metro: true },
  { name: 'Patna', region: 'igp', lat: 25.59, lon: 85.14, metro: true },
  { name: 'Varanasi', region: 'igp', lat: 25.32, lon: 82.97, metro: false },
  { name: 'Prayagraj', region: 'igp', lat: 25.43, lon: 81.85, metro: false },
  { name: 'Chandigarh', region: 'igp', lat: 30.73, lon: 76.78, metro: false },
  { name: 'Ludhiana', region: 'igp', lat: 30.9, lon: 75.86, metro: false },
  { name: 'Amritsar', region: 'igp', lat: 31.63, lon: 74.87, metro: false },
  { name: 'Dehradun', region: 'igp', lat: 30.32, lon: 78.03, metro: false },
  { name: 'Kolkata', region: 'east', lat: 22.57, lon: 88.36, metro: true },
  { name: 'Bhubaneswar', region: 'east', lat: 20.3, lon: 85.82, metro: false },
  { name: 'Guwahati', region: 'east', lat: 26.14, lon: 91.74, metro: false },
  { name: 'Ranchi', region: 'east', lat: 23.34, lon: 85.31, metro: false },
  { name: 'Mumbai', region: 'west', lat: 19.08, lon: 72.88, metro: true },
  { name: 'Pune', region: 'west', lat: 18.52, lon: 73.86, metro: true },
  { name: 'Ahmedabad', region: 'west', lat: 23.02, lon: 72.57, metro: true },
  { name: 'Surat', region: 'west', lat: 21.17, lon: 72.83, metro: false },
  { name: 'Jaipur', region: 'west', lat: 26.91, lon: 75.79, metro: true },
  { name: 'Bhopal', region: 'west', lat: 23.26, lon: 77.41, metro: true },
  { name: 'Indore', region: 'west', lat: 22.72, lon: 75.86, metro: true },
  { name: 'Nagpur', region: 'west', lat: 21.15, lon: 79.09, metro: true },
  { name: 'Bengaluru', region: 'south', lat: 12.97, lon: 77.59, metro: true },
  { name: 'Chennai', region: 'south', lat: 13.08, lon: 80.27, metro: true },
  { name: 'Hyderabad', region: 'south', lat: 17.39, lon: 78.49, metro: true },
  { name: 'Kochi', region: 'south', lat: 9.93, lon: 76.27, metro: true },
  { name: 'Visakhapatnam', region: 'south', lat: 17.69, lon: 83.22, metro: false },
  { name: 'Coimbatore', region: 'south', lat: 11.02, lon: 76.96, metro: false },
];

/** A metro line is within reach of a place this close to a metro city (the NCR and big-city sprawl). */
const METRO_REACH_KM = 40;
const EARTH_RADIUS_KM = 6371;
const RADIANS_PER_DEGREE = Math.PI / 180;

/**
 * Great-circle distance between two positions (haversine), in km.
 * @example
 * greatCircleKm(28.61, 77.21, 28.54, 77.39); // about 19
 */
export function greatCircleKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = (lat2 - lat1) * RADIANS_PER_DEGREE;
  const dLon = (lon2 - lon1) * RADIANS_PER_DEGREE;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * RADIANS_PER_DEGREE) *
      Math.cos(lat2 * RADIANS_PER_DEGREE) *
      Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

/**
 * The air region of a position: the region of the nearest table city.
 * @example
 * regionOf(26.9, 80.9); // 'igp'
 */
export function regionOf(lat: number, lon: number): Region {
  let nearest: Region = 'ncr';
  let nearestKm = Number.POSITIVE_INFINITY;
  for (const city of CITIES) {
    const km = greatCircleKm(lat, lon, city.lat, city.lon);
    if (km < nearestKm) {
      nearestKm = km;
      nearest = city.region;
    }
  }
  return nearest;
}

/**
 * True when a metro city with passenger service is within reach, so a metro swap may be offered.
 * @example
 * hasMetroNear(28.59, 77.05); // true (Dwarka, Delhi)
 */
export function hasMetroNear(lat: number, lon: number): boolean {
  return CITIES.some(
    (city) => city.metro && greatCircleKm(lat, lon, city.lat, city.lon) <= METRO_REACH_KM,
  );
}

/**
 * True when a position lies inside India's bounding box (edges count as inside): the product's
 * one "is this India" test, so places and air requests outside it are refused the same way.
 * @example
 * isInsideIndia(28.6, 77.2); // true
 */
export function isInsideIndia(lat: number, lon: number): boolean {
  return insideBounds(INDIA_BOUNDS, lat, lon);
}

/** A latitude and longitude box; the edges count as inside. */
export interface Bounds {
  readonly minLat: number;
  readonly maxLat: number;
  readonly minLon: number;
  readonly maxLon: number;
}

/**
 * True when a position lies inside a box, edges included: the one box test for India and the NCR.
 * @example
 * insideBounds({ minLat: 6, maxLat: 37.5, minLon: 68, maxLon: 98 }, 28.6, 77.2); // true
 */
export function insideBounds(bounds: Bounds, lat: number, lon: number): boolean {
  return (
    lat >= bounds.minLat && lat <= bounds.maxLat && lon >= bounds.minLon && lon <= bounds.maxLon
  );
}
