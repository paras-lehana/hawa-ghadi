/** A reader's draft applied to the form, and the clock shifts that open a flexible window. */
import { describe, expect, it } from 'vitest';
import type { ProfileDraft } from '@hawa-ghadi/core/schemas';
import {
  FLEX_WINDOW_MIN,
  applyDraft,
  flexibleAround,
  shiftTime,
} from '../../components/form/form-draft';
import { emptyForm } from '../../components/form/form-state';

const DRAFT: ProfileDraft = {
  people: [
    { label: 'Dadi', ageBand: '61-plus', conditions: ['asthma'] },
    { label: 'Riya', ageBand: '6-10', conditions: [] },
  ],
  routines: [
    {
      kind: 'walk',
      label: 'Evening walk',
      peopleLabels: ['dadi'],
      start: '18:00',
      durationMin: 40,
      mode: 'on-foot',
      distanceKm: 0,
      flexible: true,
    },
    {
      kind: 'school-run',
      label: 'School',
      peopleLabels: ['Nobody'],
      start: '07:15',
      durationMin: 30,
      mode: 'school-bus',
      distanceKm: 4,
      flexible: false,
    },
  ],
  home: { purifier: true, cooking: 'png' },
  quotes: [],
  missing: [],
};

describe('form draft', () => {
  it.each([
    ['07:30', -FLEX_WINDOW_MIN, '05:30'],
    ['01:00', -FLEX_WINDOW_MIN, '00:00'],
    ['23:00', FLEX_WINDOW_MIN, '23:59'],
    ['09:45', 30, '10:15'],
  ] as const)('shiftTime(%s, %i) is %s', (time, minutes, expected) => {
    expect(shiftTime(time, minutes)).toBe(expected);
  });

  it.each([
    ['07:30', { kind: 'flexible', earliest: '05:30', latest: '09:30' }],
    ['23:00', { kind: 'flexible', earliest: '21:00', latest: '23:59' }],
  ] as const)('flexibleAround(%s) opens %j', (start, timing) => {
    expect(flexibleAround(start)).toEqual(timing);
  });

  it('applies a draft: people by label, a flexible window, a fixed school bus, an unknown CADR', () => {
    const form = applyDraft(emptyForm(), DRAFT, 'hi');
    const [walk, school] = form.routines;
    expect(form.people.map((p) => [p.id, p.label])).toEqual([
      ['p1', 'Dadi'],
      ['p2', 'Riya'],
    ]);
    expect(walk).toMatchObject({
      personIds: ['p1'],
      timing: { kind: 'flexible', earliest: '16:00', latest: '20:00' },
      modeCanChange: true,
    });
    expect(school).toMatchObject({
      personIds: ['p1'],
      timing: { kind: 'fixed' },
      modeCanChange: false,
    });
    expect(form.home).toMatchObject({ cooking: 'png', purifierCadrM3h: Number.NaN });
    expect(form.language).toBe('hi');
  });
});
