/**
 * The air map's grid: the forecast cells around a place, and the index of each.
 *
 * Responsibility: snap a position to its 0.1° forecast cell (the server keeps one forecast per
 * cell, so every family in it reads the same series and no home is sent upstream), list the 7 × 7
 * cells centred on a place, and rate a cell from its modelled PM2.5 and PM10 the way the air clock
 * rates an hour. Boundary: pure; fetching and caching are the server's job.
 */
import { MAX_AIR_GRID_CELLS } from '../../schemas/limits.js';
import type { AirGridCell } from '../../schemas/maps.js';
import { particulateEstimate } from '../aqi.js';

/**
 * 10 cells per degree = 0.1°. CAMS itself runs at about 0.4° over India, so neighbouring cells
 * often share one value; a finer cell would only repeat it.
 */
const CELLS_PER_DEGREE = 10;
/** The distance between neighbouring cell centres, in degrees of latitude and longitude. */
export const CELL_STEP_DEG = 1 / CELLS_PER_DEGREE;
/** Cells per side: the contract's 49 cells as a square. */
const GRID_SIDE = Math.floor(Math.sqrt(MAX_AIR_GRID_CELLS));

/** A forecast cell, named by its centre. */
export interface Cell {
  readonly lat: number;
  readonly lon: number;
}

/**
 * The cell centre a position snaps to.
 * @example
 * snapToCell(28.6139, 77.209); // { lat: 28.6, lon: 77.2 }
 */
export function snapToCell(lat: number, lon: number): Cell {
  const snap = (value: number): number => Math.round(value * CELLS_PER_DEGREE) / CELLS_PER_DEGREE;
  return { lat: snap(lat), lon: snap(lon) };
}

/**
 * A cell's cache key: its centre to one decimal, the cell size.
 * @example
 * cellKey(snapToCell(28.6139, 77.209)); // '28.6,77.2'
 */
export function cellKey(cell: Cell): string {
  return `${cell.lat.toFixed(1)},${cell.lon.toFixed(1)}`;
}

/**
 * The 7 × 7 cells centred on `centre`, row by row from the north-west corner, so the list reads
 * like the map. Each centre is snapped again, so no float noise (28.900000000000002) leaks out.
 * @example
 * gridAround({ lat: 28.6, lon: 77.2 })[0]; // { lat: 28.9, lon: 76.9 }
 */
export function gridAround(centre: Cell): Cell[] {
  const reach = (GRID_SIDE - 1) / 2;
  const steps = Array.from({ length: GRID_SIDE }, (_, index) => (index - reach) * CELL_STEP_DEG);
  return steps.flatMap((south) =>
    steps.map((east) => snapToCell(centre.lat - south, centre.lon + east)),
  );
}

/**
 * One map cell: its PM2.5 and the hourly estimate from PM2.5 and PM10.
 * @example
 * gridCell({ lat: 28.6, lon: 77.2 }, 90, 80); // { lat: 28.6, lon: 77.2, pm25: 90, aqi: 200, category: 'moderate' }
 */
export function gridCell(cell: Cell, pm25: number, pm10: number | null): AirGridCell {
  const { aqi, category } = particulateEstimate(pm25, pm10);
  return { lat: cell.lat, lon: cell.lon, pm25, aqi, category };
}
