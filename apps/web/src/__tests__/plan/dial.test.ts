/**
 * Responsibility: the air clock's geometry and drawing plan. The geometry is pinned by known
 * points on the dial (noon at the top, midnight at the bottom); the model is derived from core's
 * own plan, so every count and label is checked against the plan it draws.
 * Boundary: no DOM; the SVG itself is covered by the Air clock component tests.
 */
import { describe, expect, it } from 'vitest';
import {
  DIAL_CENTRE,
  DIAL_INNER_RADIUS,
  DIAL_OUTER_RADIUS,
  angleOfMinute,
  arcPath,
  barOuterRadius,
  pointAt,
  sectorPath,
} from '../../lib/plan/dial-geometry';
import { SCALE_FLOOR_PM25, buildDialModel } from '../../lib/plan/dial-model';
import { decisionsOf, hoursOf } from '../../lib/plan/plan-view';
import { READING, planFor, sampleHousehold } from './plan-fixture';

const RADIUS = 100;

describe('dial geometry', () => {
  it.each([
    ['noon at the top', 720, { x: DIAL_CENTRE, y: DIAL_CENTRE - RADIUS }],
    ['midnight at the bottom', 0, { x: DIAL_CENTRE, y: DIAL_CENTRE + RADIUS }],
    ['06:00 on the left', 360, { x: DIAL_CENTRE - RADIUS, y: DIAL_CENTRE }],
    ['18:00 on the right', 1080, { x: DIAL_CENTRE + RADIUS, y: DIAL_CENTRE }],
  ])('puts %s', (_name, minute, expected) => {
    const point = pointAt(minute, RADIUS);
    expect(point.x).toBeCloseTo(expected.x, 1);
    expect(point.y).toBeCloseTo(expected.y, 1);
  });

  it('runs clockwise: noon is angle 0 and a later minute has a larger angle', () => {
    expect(angleOfMinute(720)).toBe(0);
    expect(angleOfMinute(900)).toBeGreaterThan(angleOfMinute(780));
  });

  it('draws a closed ring segment and an open arc, with the large-arc flag past half a turn', () => {
    expect(sectorPath(0, 60, DIAL_INNER_RADIUS, 120)).toMatch(/^M .* Z$/);
    expect(arcPath(420, 480, 160)).toMatch(/^M [\d. ]+ A 160 160 0 0 1 [\d. ]+$/);
    expect(arcPath(100, 1000, 160)).toContain(' 0 1 1 ');
    expect(arcPath(480, 420, 160)).toBe(arcPath(420, 480, 160));
  });

  it('grows a bar with PM2.5 on a shared scale, never thinner than a visible sliver', () => {
    expect(barOuterRadius(0, 100)).toBeGreaterThan(DIAL_INNER_RADIUS);
    expect(barOuterRadius(50, 100)).toBeLessThan(barOuterRadius(100, 100));
    expect(barOuterRadius(500, 100)).toBe(DIAL_OUTER_RADIUS);
    expect(barOuterRadius(10, 0)).toBeGreaterThan(DIAL_INNER_RADIUS);
  });
});

describe('dial model', () => {
  const household = sampleHousehold();
  const plan = planFor(household);

  it.each(['today', 'tomorrow'] as const)(
    'draws one bar per %s hour with its text label',
    (day) => {
      const model = buildDialModel(plan, household, day);
      const hours = hoursOf(plan, day);
      expect(model.bars).toHaveLength(hours.length);
      for (const [index, bar] of model.bars.entries()) {
        const hour = hours[index];
        expect(bar.category).toBe(hour?.category);
        expect(bar.label).toContain(`${String(hour?.hour).padStart(2, '0')}:00`);
        expect(bar.path.startsWith('M ')).toBe(true);
      }
    },
  );

  it('numbers the outings like the cards and links only the ones that move', () => {
    const model = buildDialModel(plan, household, 'today');
    const decisions = decisionsOf(plan, 'today');
    expect(model.outings.map((outing) => outing.n)).toEqual(
      decisions.map((_d, index) => index + 1),
    );
    for (const [index, outing] of model.outings.entries()) {
      expect(outing.unchanged).toBe(decisions[index]?.unchanged);
      expect(outing.linkArc === undefined).toBe(outing.unchanged);
      expect(outing.label).toContain(`Outing ${index + 1}`);
    }
  });

  it('puts the cleanest and worst windows on the rail with words for each', () => {
    const model = buildDialModel(plan, household, 'today');
    const kinds = new Set(model.rails.map((rail) => rail.kind));
    expect(kinds.has('cleanest')).toBe(true);
    expect(
      model.rails.every((rail) => /^(Cleanest|Worst) window \d\d:\d\d–\d\d:\d\d$/.test(rail.label)),
    ).toBe(true);
  });

  it('draws the raw forecast outline only where a reading moved the hour', () => {
    expect(
      buildDialModel(plan, household, 'today').bars.every((bar) => bar.modelPath === undefined),
    ).toBe(true);
    const calibrated = { ...household, reading: READING };
    const model = buildDialModel(planFor(calibrated), calibrated, 'today');
    expect(model.bars.some((bar) => bar.modelPath !== undefined)).toBe(true);
  });

  it('never draws a bar taller than the ring', () => {
    expect(SCALE_FLOOR_PM25).toBeGreaterThan(0);
    const model = buildDialModel(plan, household, 'tomorrow');
    expect(model.bars.length).toBeGreaterThan(0);
    expect(barOuterRadius(SCALE_FLOOR_PM25 * 100, SCALE_FLOOR_PM25)).toBe(DIAL_OUTER_RADIUS);
  });
});
