/**
 * Tests for the air map's grid (engine/map/air-grid.ts).
 *
 * Responsibility: pin the 0.1° snapping every forecast cell shares, the cache key, the 7 × 7 grid
 * around a centre (centred, evenly spaced, north-west first, free of float noise, inside the
 * contract) and a cell's index from PM2.5 and PM10. Boundary: expected indices come from the AQI
 * engine itself.
 */
import { describe, expect, it } from 'vitest';
import { particulateEstimate } from '../engine/aqi.js';
import {
  CELL_STEP_DEG,
  cellKey,
  gridAround,
  gridCell,
  snapToCell,
} from '../engine/map/air-grid.js';
import { MAX_AIR_GRID_CELLS } from '../schemas/limits.js';
import { airGridCellSchema } from '../schemas/maps.js';

const DELHI = snapToCell(28.6139, 77.209);
/** One decimal: what a 0.1° cell centre prints as. */
const tenths = (value: number): boolean => Number(value.toFixed(1)) === value;

describe('forecast cells', () => {
  it('snaps a position to its 0.1° cell centre and names the cell by it', () => {
    expect(DELHI).toEqual({ lat: 28.6, lon: 77.2 });
    expect(snapToCell(12.9716, 77.5946)).toEqual({ lat: 13, lon: 77.6 });
    expect([cellKey(DELHI), cellKey(snapToCell(12.9716, 77.5946))]).toEqual([
      '28.6,77.2',
      '13.0,77.6',
    ]);
    expect(CELL_STEP_DEG).toBe(0.1);
  });
});

describe('gridAround', () => {
  const grid = gridAround(DELHI);

  it('lists the contract’s 49 cells, row by row from the north-west corner', () => {
    expect(grid).toHaveLength(MAX_AIR_GRID_CELLS);
    expect([grid[0], grid[6], grid[24], grid[48]]).toEqual([
      { lat: 28.9, lon: 76.9 },
      { lat: 28.9, lon: 77.5 },
      DELHI,
      { lat: 28.3, lon: 77.5 },
    ]);
  });

  it('spaces neighbours one cell apart, with no float noise in any centre', () => {
    expect(grid.every((cell) => tenths(cell.lat) && tenths(cell.lon))).toBe(true);
    const east = (grid[1]?.lon ?? 0) - (grid[0]?.lon ?? 0);
    const south = (grid[0]?.lat ?? 0) - (grid[7]?.lat ?? 0);
    expect([east, south].map((step) => step.toFixed(6))).toEqual(['0.100000', '0.100000']);
    expect(new Set(grid.map(cellKey)).size).toBe(grid.length);
  });
});

describe('gridCell', () => {
  it('rates a cell from PM2.5 and PM10 the way the air clock rates an hour', () => {
    const cell = gridCell(DELHI, 40, 400);
    const { aqi, category } = particulateEstimate(40, 400);
    expect(cell).toEqual({ ...DELHI, pm25: 40, aqi, category });
    expect(airGridCellSchema.safeParse(cell).success).toBe(true);
  });

  it('rates PM2.5 alone when PM10 is missing, and caps the index at 500', () => {
    expect(gridCell(DELHI, 105, null)).toMatchObject({ aqi: 250, category: 'poor' });
    expect(gridCell(DELHI, 1500, 1500)).toMatchObject({ aqi: 500, category: 'severe' });
  });
});
