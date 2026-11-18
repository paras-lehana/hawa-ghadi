/**
 * Responsibility: the form's two geographic rules — a device location is rounded to 2 decimals,
 * and a position is "in India" exactly when it lies inside core's INDIA_BOUNDS.
 * Boundary: pure functions; the bounds are core's, so the cases are derived from them.
 */
import { describe, expect, it } from 'vitest';
import { INDIA_BOUNDS } from '@hawa-ghadi/core/schemas';
import { isInIndia, roundCoord } from '../../lib/geo';

const { minLat, maxLat, minLon, maxLon } = INDIA_BOUNDS;

describe('roundCoord', () => {
  it.each([
    [28.61394, 28.61],
    [77.20902, 77.21],
    [12.3449, 12.34],
    [-33.8688, -33.87],
  ])('rounds %f to %f', (value, expected) => {
    expect(roundCoord(value)).toBe(expected);
  });
});

describe('isInIndia', () => {
  it.each([
    ['Delhi', 28.61, 77.21],
    ['Kanyakumari', 8.08, 77.54],
    ['the south-west corner', minLat, minLon],
    ['the north-east corner', maxLat, maxLon],
  ])('accepts %s', (_name, lat, lon) => {
    expect(isInIndia(lat, lon)).toBe(true);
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
    expect(isInIndia(lat, lon)).toBe(false);
  });
});
