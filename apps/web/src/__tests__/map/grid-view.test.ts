/**
 * The air map's pure helpers: a cell's square and the grid's box, the square's size on the
 * ground, core's CPCB colours and spans, the eight compass points, every cell's place from home
 * nearest first, the cleanest and worst cell, and the grid's hour in words. Expected values are
 * hand-checked points (a 0.1° step is 11 km) or read from core's own tables.
 */
import { describe, expect, it } from 'vitest';
import { AQI_CATEGORY_STYLE } from '@hawa-ghadi/core/domain';
import { AQI_CATEGORIES } from '@hawa-ghadi/core/schemas';
import {
  HOME_CELL_WORDS,
  categorySpan,
  cellBox,
  cellColour,
  cellSizeKm,
  compassPoint,
  gridBox,
  gridExtremes,
  gridHourWords,
  readingWords,
  readingsByDistance,
} from '../../lib/map/grid-view';
import { formatShortDate } from '../../lib/plan/time';
import { CATEGORY_WORDS } from '../../lib/plan/words';
import { GRID, HOME } from './map-fixture';

describe('squares and boxes', () => {
  it('gives a cell the square half a step to each side of its centre', () => {
    const box = cellBox({ lat: 28.6, lon: 77.2 }, 0.1);
    expect(box.south).toBeCloseTo(28.55);
    expect(box.north).toBeCloseTo(28.65);
    expect(box.west).toBeCloseTo(77.15);
    expect(box.east).toBeCloseTo(77.25);
  });

  it('fits the whole grid: the outer cells plus half a step', () => {
    const box = gridBox(GRID);
    expect(box.south).toBeCloseTo(HOME.lat - 0.35);
    expect(box.north).toBeCloseTo(HOME.lat + 0.35);
    expect(box.west).toBeCloseTo(HOME.lon - 0.35);
    expect(box.east).toBeCloseTo(HOME.lon + 0.35);
  });

  it('says a 0.1° square is 11 km across', () => {
    expect(cellSizeKm(0.1)).toBe(11);
  });
});

describe('colours and key', () => {
  it.each(AQI_CATEGORIES)('colours %s with core’s CPCB fill', (category) => {
    expect(cellColour(category)).toBe(AQI_CATEGORY_STYLE[category].fill);
  });

  it('spans the CPCB index from 0 to 500 without gaps', () => {
    expect(AQI_CATEGORIES.map(categorySpan)).toEqual([
      '0–50',
      '51–100',
      '101–200',
      '201–300',
      '301–400',
      '401–500',
    ]);
  });

  it('reads a cell in words with its category', () => {
    const cell = { lat: 28.6, lon: 77.2, pm25: 182.6, aqi: 312, category: 'very-poor' } as const;
    expect(readingWords(cell)).toBe('AQI 312 (Very poor), PM2.5 183 µg/m³');
  });
});

describe('compass points', () => {
  const from = { lat: 28.6, lon: 77.2 };
  it.each([
    [0.1, 0, 'north'],
    [0.1, 0.1, 'north-east'],
    [0, 0.1, 'east'],
    [-0.1, 0.1, 'south-east'],
    [-0.1, 0, 'south'],
    [-0.1, -0.1, 'south-west'],
    [0, -0.1, 'west'],
    [0.1, -0.1, 'north-west'],
  ])('a cell %f° north and %f° east is to the %s', (north, east, point) => {
    expect(compassPoint(from, { lat: from.lat + north, lon: from.lon + east })).toBe(point);
  });
});

describe('readings from home', () => {
  const readings = readingsByDistance(GRID, HOME);

  it('lists every cell once, nearest first, starting with the one home is in', () => {
    expect(readings).toHaveLength(GRID.cells.length);
    expect(readings[0]?.where).toBe(HOME_CELL_WORDS);
    const distances = readings.map((reading) => reading.km);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
    // At 28.6° N a tenth of a degree east or west is 9.8 km, north or south 11.1 km.
    expect(readings.slice(1, 5).map((reading) => reading.where)).toEqual([
      '10 km east',
      '10 km west',
      '11 km north',
      '11 km south',
    ]);
  });

  it('names the clean corner and the bad neighbour by distance and direction', () => {
    const extremes = gridExtremes(readings);
    expect(extremes?.cleanest.where).toBe('44 km south-west');
    expect(extremes?.cleanest.cell.pm25).toBe(40);
    expect(extremes?.worst.where).toBe('15 km north-east');
    expect(CATEGORY_WORDS[extremes?.worst.cell.category ?? 'good']).toBe('Severe');
  });

  it('has no extremes without readings', () => {
    expect(gridExtremes([])).toBeUndefined();
  });
});

describe('the hour', () => {
  it.each(['07:00', '23:30'])('reads %s as a clock time and a short date', (clock) => {
    expect(gridHourWords(`2026-11-19T${clock}`)).toBe(
      `${clock} on ${formatShortDate('2026-11-19')}`,
    );
  });

  it('shows an hour in any other format as it was sent', () => {
    expect(gridHourWords('this hour')).toBe('this hour');
  });
});
