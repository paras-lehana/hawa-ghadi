/**
 * Tests for the community advisory (community.ts).
 *
 * Responsibility: pin activity slots inside their allowed hours, advice by category, collective weekly totals, the GRAP block and the notice. Boundary: totals are rebuilt from the emission engine, not hand-computed.
 */
import { describe, expect, it } from 'vitest';
import { GROUP_ACTIVITY_PROFILE } from '../domain/copy.js';
import { buildAdvisory } from '../engine/community.js';
import { tripEmission } from '../engine/emissions.js';
import {
  communityAdvisorySchema,
  GROUP_ACTIVITIES,
  type CommunityInput,
} from '../schemas/community.js';
import { MAX_NOTICE_LINES } from '../schemas/limits.js';
import { dwarka, flatAir, planOf, sampleHousehold } from './helpers.js';

const input: CommunityInput = {
  kind: 'society',
  name: 'Green Valley Apartments',
  households: 200,
  adoption: 0.2,
  activities: ['walking-group', 'outdoor-event', 'sports-period'],
  usualMode: 'car-windows-open',
  switchTo: 'metro',
  tripKm: 12,
};
const plan = planOf(sampleHousehold('noida-society'));
const hourOf = (clock: string): number => Number(clock.slice(0, 2));

describe('buildAdvisory', () => {
  const advisory = buildAdvisory(input, plan);
  it('is a valid advisory with a title and the plan’s GRAP block', () => {
    expect(communityAdvisorySchema.safeParse(advisory).success).toBe(true);
    expect(advisory.title).toBe('Smog advisory for Green Valley Apartments');
    expect(advisory.grap).toBe(plan.grap);
  });
  it('gives each activity a slot on each planned day, inside its hours and as long as the activity', () => {
    expect(advisory.activityWindows).toHaveLength(input.activities.length * plan.days.length);
    for (const { activity, window } of advisory.activityWindows) {
      const profile = GROUP_ACTIVITY_PROFILE[activity];
      const length =
        hourOf(window.end) * 60 +
        Number(window.end.slice(3)) -
        (hourOf(window.start) * 60 + Number(window.start.slice(3)));
      expect(hourOf(window.start)).toBeGreaterThanOrEqual(profile.fromHour);
      expect(length).toBe(profile.minutes);
    }
  });
  it('counts switching households and the weekly street saving of two trips a day on five days', () => {
    const now = tripEmission('car-windows-open', 12, 1);
    const next = tripEmission('metro', 12, 1);
    expect(advisory.collective.switchingHouseholds).toBe(40);
    expect(advisory.collective.emitLessPm25GPerWeek.mid).toBeCloseTo(
      (now.pm25G.mid - next.pm25G.mid) * 40 * 10,
      0,
    );
    expect(advisory.collective.emitLessCo2KgPerWeek.mid).toBeCloseTo(
      (now.co2Kg.mid - next.co2Kg.mid) * 40 * 10,
      0,
    );
  });
  it('says "more" when the switch emits more, and zero when nothing changes', () => {
    const worse = buildAdvisory(
      { ...input, usualMode: 'metro', switchTo: 'car-windows-open' },
      plan,
    );
    expect(worse.collective.emitLessCo2KgPerWeek.mid).toBeLessThan(0);
    expect(worse.notice.join(' ')).toContain('g more PM2.5');
    expect(
      buildAdvisory({ ...input, switchTo: 'car-windows-open' }, plan).collective
        .emitLessPm25GPerWeek,
    ).toEqual({ low: 0, mid: 0, high: 0 });
  });
  it('keeps the notice to one printed page, headlines first, the group line and disclaimer last', () => {
    const full = buildAdvisory({ ...input, activities: [...GROUP_ACTIVITIES] }, plan);
    expect(full.notice.length).toBeLessThanOrEqual(MAX_NOTICE_LINES);
    expect(full.notice[0]).toBe('Smog notice: Green Valley Apartments');
    expect(full.notice[1]).toBe(plan.days[0]?.headline);
    expect(full.notice.at(-2)).toContain('If 40 of 200 households');
    expect(full.notice.at(-1)).toBe(plan.disclaimer);
    expect(full.notice.join(' ')).toContain('GRAP (Delhi NCR)');
  });
  it('cites only trace entries the plan has', () => {
    const ids = new Set(plan.trace.map((entry) => entry.id));
    expect(advisory.traceIds.length).toBeGreaterThan(0);
    expect(advisory.traceIds.every((id) => ids.has(id))).toBe(true);
  });
});

describe('advice by air and place', () => {
  it('tells the group to hold activities indoors when even the cleanest slot is severe', () => {
    const severe = buildAdvisory(input, planOf(sampleHousehold('noida-society'), flatAir(500)));
    expect(severe.activityWindows.every((entry) => entry.advice.includes('postpone'))).toBe(true);
    expect(severe.grap.impliedStage).toBeGreaterThanOrEqual(3);
    expect(severe.notice.join(' ')).toContain('CAQM announces the actual stage');
  });
  it('says go ahead on a clean day and has no GRAP line outside the NCR', () => {
    const calm = buildAdvisory(input, planOf(sampleHousehold('bengaluru-cyclist')));
    expect(calm.activityWindows.every((entry) => entry.advice.includes('Go ahead'))).toBe(true);
    expect(calm.grap.applies).toBe(false);
    expect(calm.notice.join(' ')).not.toContain('GRAP');
  });
  it('says the forecast implies no stage in the NCR on a clean day', () => {
    expect(buildAdvisory(input, planOf(dwarka(), flatAir(20))).notice.join(' ')).toContain(
      'implies no stage',
    );
  });
  it('plans only the days the forecast covers', () => {
    const short = buildAdvisory(input, planOf(dwarka(), flatAir(150, { count: 30 })));
    expect(short.activityWindows.every((entry) => entry.day === 'today')).toBe(true);
  });
});
