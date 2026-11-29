/**
 * Tests for the windows engine (windows.ts).
 *
 * Responsibility: pin the mean of an hourly series over any stretch and the cleanest and worst windows chosen from each day's own data. Boundary: hourly rows come from the real calibrate and hour-labelling path, shaped by a PM2.5 function.
 */
import { describe, expect, it } from 'vitest';
import { calibrate } from '../engine/calibrate.js';
import { toHourAir } from '../engine/day/hours.js';
import { toPlanHours } from '../engine/series.js';
import { cleanestWindow, dayOffsetHours, meanOver, worstWindow } from '../engine/windows.js';
import type { HourAir } from '../schemas/plan.js';
import { airOf, must, TODAY } from './helpers.js';

/** Hourly rows for a PM2.5 shape counted from today 00:00. */
function hoursOf(shape: (index: number) => number, count = 48): HourAir[] {
  return toHourAir(
    calibrate(must(toPlanHours(airOf({ pm25: shape, count }), TODAY)), undefined, TODAY),
  );
}
/** Today: clean at 14:00-16:00, worst at 21:00-23:00. Tomorrow: clean at 10:00-12:00. */
const shaped = (index: number): number => {
  const hour = index % 24;
  if (index < 24) return hour === 14 || hour === 15 ? 20 : hour === 21 || hour === 22 ? 300 : 100;
  return hour === 10 || hour === 11 ? 15 : 120;
};

describe('meanOver', () => {
  it.each([
    { values: [10, 20], start: 30, minutes: 60, mean: 15 },
    { values: [10, 20], start: 0, minutes: 120, mean: 15 },
    { values: [10, 20, 30], start: 45, minutes: 90, mean: 20 },
  ])(
    'averages $values from minute $start for $minutes minutes, each hour holding its value',
    ({ values, start, minutes, mean }) => {
      expect(meanOver(values, start, minutes)).toBeCloseTo(mean, 9);
    },
  );
  it.each([
    { start: -1, minutes: 30 },
    { start: 0, minutes: 0 },
    { start: 90, minutes: 60 },
  ])(
    'is undefined when minute $start for $minutes minutes leaves the data',
    ({ start, minutes }) => {
      expect(meanOver([10, 20], start, minutes)).toBeUndefined();
    },
  );
});

describe('cleanest and worst windows', () => {
  const hours = hoursOf(shaped);
  it('find each day’s own cleanest and worst two hours by PM2.5', () => {
    expect(cleanestWindow(hours, 'today', { fromHour: 6, toHour: 23, minutes: 120 })).toMatchObject(
      {
        day: 'today',
        start: '14:00',
        end: '16:00',
        meanPm25: 20,
      },
    );
    expect(worstWindow(hours, 'today', { fromHour: 6, toHour: 23, minutes: 120 })).toMatchObject({
      start: '21:00',
      end: '23:00',
      meanPm25: 300,
      category: 'severe',
    });
    expect(
      cleanestWindow(hours, 'tomorrow', { fromHour: 6, toHour: 23, minutes: 120 }),
    ).toMatchObject({
      day: 'tomorrow',
      start: '10:00',
      meanPm25: 15,
    });
  });
  it('steps by half an hour, takes the earliest of equal windows and reports the mean index', () => {
    const window = cleanestWindow(hours, 'today', { fromHour: 10, toHour: 17, minutes: 30 });
    expect(window?.start).toBe('14:00');
    const dip = hoursOf((index) => (index === 15 ? 20 : 100));
    expect(cleanestWindow(dip, 'today', { fromHour: 10, toHour: 17, minutes: 60 })?.start).toBe(
      '15:00',
    );
    expect(window?.meanAqi).toBe(hours[14]?.aqi);
  });
  it('shows a window that ends at midnight as 23:59 and refuses one that does not fit', () => {
    expect(
      cleanestWindow(hours, 'today', { fromHour: 22, toHour: 24, minutes: 120 }),
    ).toMatchObject({
      start: '22:00',
      end: '23:59',
    });
    expect(
      cleanestWindow(hours, 'today', { fromHour: 23, toHour: 24, minutes: 120 }),
    ).toBeUndefined();
  });
  it('has no candidate where the forecast ends', () => {
    expect(
      cleanestWindow(hoursOf(shaped, 30), 'tomorrow', { fromHour: 6, toHour: 23, minutes: 120 }),
    ).toBeUndefined();
  });
  it('knows where each day starts', () => {
    expect([dayOffsetHours('today'), dayOffsetHours('tomorrow')]).toEqual([0, 24]);
  });
});
