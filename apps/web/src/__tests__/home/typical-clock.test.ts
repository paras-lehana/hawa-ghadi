/**
 * The hero's air clock model: core's typical Delhi winter day on the plan's dial, the cleanest two
 * hours found by core's own window search, the hand resting in their middle, and every bar in the
 * CPCB colour core gives its hour.
 */
import { describe, expect, it } from 'vitest';
import { AQI_CATEGORY_STYLE } from '@hawa-ghadi/core/domain';
import { HOME_CLOCK, TYPICAL_CITY, typicalClock } from '../../components/home/typical-clock';

function delhi(): NonNullable<ReturnType<typeof typicalClock>> {
  const clock = typicalClock(TYPICAL_CITY);
  if (clock === undefined) throw new Error('core has no typical day for Delhi');
  return clock;
}

describe('typicalClock', () => {
  it('finds the afternoon gap as the cleanest two hours of a Delhi winter day', () => {
    const clock = delhi();
    expect(clock.city).toBe('Delhi');
    expect(clock.window).toMatchObject({ start: '14:00', end: '16:00', category: 'satisfactory' });
    expect(clock.window.arc).toMatch(/^M [\d.]+ [\d.]+ A 76 76 0 0 1 /);
  });

  it('rests the hand at 15:00, the middle of the window, 45 degrees past noon', () => {
    expect(delhi().handDegrees).toBe(45);
  });

  it('draws one bar per hour, starting with the hour under the hand', () => {
    const hours = delhi().bars.map((bar) => bar.hour);
    expect(hours).toHaveLength(24);
    expect(hours.slice(0, 2)).toEqual([15, 16]);
    expect(hours.at(-1)).toBe(14);
    expect(new Set(hours).size).toBe(24);
  });

  it('keeps each hour’s PM2.5, dirtiest late evening and cleanest mid-afternoon', () => {
    const pm25 = new Map(delhi().bars.map((bar) => [bar.hour, bar.pm25]));
    const values = [...pm25.values()];
    expect(pm25.get(22)).toBe(Math.max(...values));
    expect(pm25.get(15)).toBe(Math.min(...values));
  });

  it('is the clock the home page shares', () => {
    expect(HOME_CLOCK).toEqual(delhi());
  });

  it('colours the bars from core’s CPCB table: clean afternoon, very poor evening', () => {
    const fills = new Map(delhi().bars.map((bar) => [bar.hour, bar.fill]));
    expect(fills.get(15)).toBe(AQI_CATEGORY_STYLE.satisfactory.fill);
    expect(fills.get(22)).toBe(AQI_CATEGORY_STYLE['very-poor'].fill);
  });

  it('puts the sun on its arc above the window', () => {
    const clock = delhi();
    expect(clock.sun.x).toBeGreaterThan(180);
    expect(clock.sun.y).toBeLessThan(180);
    expect(clock.daylightArc).toMatch(/A 164 164 0 0 1/);
  });

  it('has no clock for a city core does not know', () => {
    expect(typicalClock('Atlantis')).toBeUndefined();
  });
});
