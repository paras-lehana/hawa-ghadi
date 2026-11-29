/**
 * Tests for the Indian AQI engine (aqi.ts).
 *
 * Responsibility: pin the CPCB sub-indices at every band edge, the categories, the PM-only estimate and the 24-hour daily index. Boundary: expected values come from the breakpoint table itself or from inputs the test owns.
 */
import { describe, expect, it } from 'vitest';
import { NAQI_INDEX_UPPER, NAQI_UPPER } from '../domain/air/naqi.js';
import { POLLUTANTS } from '../schemas/air.js';
import { AQI_CATEGORIES } from '../schemas/plan.js';
import {
  aqiFromConcentrations,
  bulletinIndex,
  categoryOf,
  dailyAqi,
  particulateEstimate,
  pm25ForAqi,
  subIndex,
} from '../engine/aqi.js';
import type { SeriesHour } from '../engine/series.js';

const CO_UG_PER_MG = 1000;
const hour = (over: Partial<SeriesHour>): SeriesHour => ({
  t: 'x',
  pm25: 50,
  pm10: 80,
  no2: 20,
  o3: 30,
  co: 800,
  so2: 10,
  ...over,
});

describe('subIndex', () => {
  const edges = POLLUTANTS.flatMap((pollutant) =>
    NAQI_INDEX_UPPER.map((index, band) => ({
      pollutant,
      index,
      band,
      value: NAQI_UPPER[pollutant][band] ?? 0,
    })),
  );
  it.each(edges)(
    '$pollutant at the top of band $band is index $index',
    ({ pollutant, index, value }) => {
      const unit = pollutant === 'co' ? CO_UG_PER_MG : 1;
      expect(subIndex(pollutant, value * unit)).toBeCloseTo(index, 6);
    },
  );
  it('is zero at zero, linear inside a band and capped at 500', () => {
    expect(subIndex('pm25', 0)).toBe(0);
    expect(subIndex('pm25', 105)).toBeCloseTo(250, 6);
    expect(subIndex('pm25', 5000)).toBe(500);
  });
});

describe('band edges, both directions', () => {
  // Hand-checked against the CPCB table: an edge belongs to the band below it, the next value
  // starts the band above, nothing goes below 0 and the top of the scale holds above it.
  it.each([
    ['pm25', -1, 0],
    ['pm25', 30, 50],
    ['pm25', 31, 50 + 50 / 30],
    ['pm25', 120, 300],
    ['pm25', 121, 300 + 100 / 130],
    ['pm25', 380, 500],
    ['pm25', 381, 500],
    ['pm10', 100, 100],
    ['pm10', 101, 100 + 100 / 150],
    ['co', 2500, 100 + 100 * (0.5 / 8)],
    ['co', 51_000, 500],
  ] as const)('subIndex(%s, %d) is %d', (pollutant, value, index) => {
    expect(subIndex(pollutant, value)).toBeCloseTo(index, 9);
  });

  it.each([
    [-10, 0],
    [50, 30],
    [51, 30 + 30 / 50],
    [100, 60],
    [101, 60 + 30 / 100],
    [400, 250],
    [401, 250 + 130 / 100],
    [500, 380],
    [501, 380],
  ])('pm25ForAqi(%d) is %d', (index, concentration) => {
    expect(pm25ForAqi(index)).toBeCloseTo(concentration, 9);
  });
});

describe('pm25ForAqi', () => {
  it.each([0, 25, 50, 150, 200, 250, 300, 400, 500])('inverts subIndex at %i', (index) => {
    expect(subIndex('pm25', pm25ForAqi(index))).toBeCloseTo(index, 6);
  });
  it('stops at the top of the scale', () => {
    expect(pm25ForAqi(900)).toBe(NAQI_UPPER.pm25.at(-1));
  });
});

describe('categoryOf', () => {
  it.each(NAQI_INDEX_UPPER.map((upper, band) => ({ upper, band })))(
    'index $upper is category $band',
    ({ upper, band }) => {
      expect(categoryOf(upper)).toBe(AQI_CATEGORIES[band]);
    },
  );
  it('puts the first index of the next band one category up and anything above 500 in severe', () => {
    expect(categoryOf(51)).toBe('satisfactory');
    expect(categoryOf(900)).toBe('severe');
  });
});

describe('aqiFromConcentrations', () => {
  it('is the highest sub-index with its pollutant', () => {
    const result = aqiFromConcentrations({ pm25: 90, pm10: 80, no2: 10 });
    expect(result).toEqual({ aqi: 200, category: 'moderate', dominant: 'pm25' });
  });
  it('needs a particulate', () => {
    expect(aqiFromConcentrations({ no2: 500, co: 9000 })).toBeUndefined();
    expect(aqiFromConcentrations({})).toBeUndefined();
  });
  it('reads CO in mg/m³ after converting from µg/m³', () => {
    expect(aqiFromConcentrations({ pm25: 1, co: 17 * CO_UG_PER_MG })?.dominant).toBe('co');
  });
});

describe('particulateEstimate', () => {
  it('is the larger of the PM2.5 and PM10 sub-indices, rounded, with its category', () => {
    const pm10Wins = particulateEstimate(40, 400);
    const pm10Index = Math.round(subIndex('pm10', 400));
    expect(pm10Wins).toEqual({ aqi: pm10Index, category: categoryOf(pm10Index), dominant: 'pm10' });
    expect(particulateEstimate(90, 80)).toEqual(aqiFromConcentrations({ pm25: 90, pm10: 80 }));
  });
  it('rates PM2.5 alone when PM10 is missing', () => {
    expect(particulateEstimate(105, null)).toEqual({
      aqi: 250,
      category: 'poor',
      dominant: 'pm25',
    });
  });
});

describe('dailyAqi', () => {
  const day = (over: Partial<SeriesHour>): SeriesHour[] =>
    Array.from({ length: 24 }, () => hour(over));
  it('leaves ozone out however high it is', () => {
    const result = dailyAqi(day({ pm25: 40, pm10: 60, o3: 900 }));
    expect(result?.dominant).not.toBe('o3');
    expect(result?.aqi).toBe(
      aqiFromConcentrations({ pm25: 40, pm10: 60, no2: 20, so2: 10, co: 800 })?.aqi,
    );
  });
  it('averages CO over the last eight hours only', () => {
    const hours = day({ pm25: 1, pm10: 1, no2: 1, so2: 1 }).map((entry, index) => ({
      ...entry,
      co: index >= 16 ? 20_000 : 0,
    }));
    expect(dailyAqi(hours)?.dominant).toBe('co');
  });
  it('uses what a short window has and declines an empty or particulate-free one', () => {
    expect(dailyAqi(day({}).slice(0, 5))?.aqi).toBeGreaterThan(0);
    expect(dailyAqi([])).toBeUndefined();
    expect(dailyAqi(day({ pm10: null }))?.dominant).toBe('pm25');
  });
});

describe('bulletinIndex', () => {
  it('is 16:00 of each day counted from today midnight', () => {
    expect([bulletinIndex(0), bulletinIndex(1)]).toEqual([16, 40]);
  });
});
