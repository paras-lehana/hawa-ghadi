/**
 * Tests for the map contracts (schemas/maps.ts): session tokens Google accepts, place ids that
 * cannot leave the URL path, a suggestion query cleaned like every typed field, heatmap tiles that
 * exist at their zoom, and the grid's bounds. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import { MAX_AIR_GRID_CELLS, MAX_HEATMAP_ZOOM, MIN_HEATMAP_ZOOM } from '../schemas/limits.js';
import {
  airGridSchema,
  heatmapTileParamsSchema,
  mapCapabilitiesSchema,
  placeDetailsQuerySchema,
  placeSuggestQuerySchema,
  sessionTokenSchema,
} from '../schemas/maps.js';

const accepts = (schema: { safeParse: (value: unknown) => { success: boolean } }, value: unknown) =>
  schema.safeParse(value).success;

const CELL = { lat: 28.6, lon: 77.2, pm25: 120, aqi: 300, category: 'poor' };

describe('place search contracts', () => {
  it('accepts session tokens of 8 to 36 URL-safe characters, as Google does', () => {
    const uuid = '0b8e5f6a-3c2d-4e1f-9a7b-6c5d4e3f2a1b';
    expect(['abcd1234', uuid, 'A'.repeat(36)].every((t) => accepts(sessionTokenSchema, t))).toBe(
      true,
    );
    expect(
      ['short', 'A'.repeat(37), 'has space1', 'slash/1234'].some((t) =>
        accepts(sessionTokenSchema, t),
      ),
    ).toBe(false);
  });

  it('cleans the typed query and keeps place ids to letters, digits, "-" and "_"', () => {
    const query = placeSuggestQuerySchema.parse({ q: ' Dwarka 9876543210 ', session: 'abcd1234' });
    expect(query.q).toBe('Dwarka [PHONE]');
    expect(accepts(placeDetailsQuerySchema, { id: 'ChIJ_x-1', session: 'abcd1234' })).toBe(true);
    for (const id of ['../admin', 'a b', 'x'.repeat(513), '']) {
      expect(accepts(placeDetailsQuerySchema, { id, session: 'abcd1234' }), id).toBe(false);
    }
  });
});

describe('air map contracts', () => {
  it('accepts heatmap tiles that exist at their zoom, from region to neighbourhood', () => {
    const tile = (z: number, x: number, y: number) => accepts(heatmapTileParamsSchema, { z, x, y });
    expect(heatmapTileParamsSchema.parse({ z: '10', x: '730', y: '420' })).toEqual({
      z: 10,
      x: 730,
      y: 420,
    });
    expect([tile(MIN_HEATMAP_ZOOM, 63, 63), tile(MAX_HEATMAP_ZOOM, 0, 0)]).toEqual([true, true]);
    expect([
      tile(MIN_HEATMAP_ZOOM, 64, 0),
      tile(10, 0, 1024),
      tile(5, 0, 0),
      tile(17, 0, 0),
    ]).toEqual([false, false, false, false]);
  });

  it('bounds the grid to 49 cells and names the map capabilities', () => {
    const grid = (cells: unknown[]) =>
      accepts(airGridSchema, {
        hour: '2026-11-19T07:30',
        stepDeg: 0.1,
        cells,
        attribution: 'CAMS',
      });
    expect([
      grid([CELL]),
      grid([]),
      grid(Array.from({ length: MAX_AIR_GRID_CELLS + 1 }, () => CELL)),
    ]).toEqual([true, false, false]);
    expect(accepts(mapCapabilitiesSchema, { places: 'google', heatmap: false })).toBe(true);
    expect(accepts(mapCapabilitiesSchema, { places: 'maps', heatmap: false })).toBe(false);
  });
});
