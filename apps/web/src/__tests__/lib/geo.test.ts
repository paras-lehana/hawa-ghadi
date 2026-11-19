/**
 * Responsibility: a device location is rounded to 2 decimals before the form keeps it.
 * Boundary: pure arithmetic; whether a place is in India is core's `isInsideIndia`, tested there.
 */
import { describe, expect, it } from 'vitest';
import { roundCoord } from '../../lib/geo';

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
