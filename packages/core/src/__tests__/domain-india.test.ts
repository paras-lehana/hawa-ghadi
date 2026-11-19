/**
 * Tests for the one "is this India" check.
 *
 * Responsibility: a position is inside exactly when it lies in INDIA_BOUNDS, edges included, so
 * the server, the plan engine and the web form refuse the same places. Boundary: pure; the cases
 * are derived from the bounds so a change to the box keeps them honest.
 */
import { describe, expect, it } from 'vitest';
import { isInsideIndia } from '../domain/air/cities.js';
import { INDIA_BOUNDS } from '../schemas/limits.js';

const { minLat, maxLat, minLon, maxLon } = INDIA_BOUNDS;

describe('isInsideIndia', () => {
  it.each([
    ['Delhi', 28.61, 77.21],
    ['Kanyakumari', 8.08, 77.54],
    ['the south-west corner', minLat, minLon],
    ['the north-east corner', maxLat, maxLon],
  ])('accepts %s', (_name, lat, lon) => {
    expect(isInsideIndia(lat, lon)).toBe(true);
  });

  it.each([
    ['London', 51.5, -0.12],
    ['Dubai', 25.2, 55.3],
    ['Singapore', 1.35, 103.82],
    ['just south of the box', minLat - 0.01, 78],
    ['just north of the box', maxLat + 0.01, 78],
    ['just west of the box', 20, minLon - 0.01],
    ['just east of the box', 20, maxLon + 0.01],
  ])('refuses %s', (_name, lat, lon) => {
    expect(isInsideIndia(lat, lon)).toBe(false);
  });
});
