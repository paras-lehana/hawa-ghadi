/**
 * Responsibility: the form's pure steps — ids, drafts applied to the form, clock shifts, and
 * validation mapped to field ids with family-facing messages built from core's limits.
 * Boundary: no rendering; the page test covers the same steps through the UI.
 */
import { describe, expect, it } from 'vitest';
import { MAX_DURATION_MIN, type ProfileDraft, type Routine } from '@hawa-ghadi/core/schemas';
import { FLEX_WINDOW_MIN, applyDraft, shiftTime } from '../../components/form/form-draft';
import { type FormState, emptyForm, nextId, removePerson } from '../../components/form/form-state';
import {
  FUTURE_READING_MESSAGE,
  fieldId,
  validateForm,
} from '../../components/form/form-validation';
import { FORM_OUTSIDE_INDIA_MESSAGE } from '../../lib/geo';
import { sampleHousehold } from '../helpers';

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

describe('form steps', () => {
  it.each([
    ['p', [], 'p1'],
    ['p', ['p1', 'p3'], 'p4'],
    ['r', ['r2', 'x9'], 'r3'],
  ] as const)('nextId(%s, %j) is %s', (prefix, taken, expected) => {
    expect(nextId(prefix, taken)).toBe(expected);
  });

  it.each([
    ['07:30', -FLEX_WINDOW_MIN, '05:30'],
    ['01:00', -FLEX_WINDOW_MIN, '00:00'],
    ['23:00', FLEX_WINDOW_MIN, '23:59'],
    ['09:45', 30, '10:15'],
  ] as const)('shiftTime(%s, %i) is %s', (time, minutes, expected) => {
    expect(shiftTime(time, minutes)).toBe(expected);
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

  it('removes a person from the outings they were on', () => {
    const form = removePerson(applyDraft(emptyForm(), DRAFT, 'en'), 'p1');
    expect(form.routines.map((r) => r.personIds)).toEqual([[], []]);
  });
});

describe('validateForm', () => {
  it('accepts a complete household (core sample) as it is', () => {
    const household = sampleHousehold();
    expect(validateForm(household)).toEqual({ ok: true, value: household });
  });

  it('names every missing detail by field id, place first', () => {
    const form = { ...emptyForm(), home: { ...emptyForm().home, ceilingM: Number.NaN } };
    const result = validateForm(form);
    expect(result.ok).toBe(false);
    const errors = result.ok ? {} : result.error;
    expect(Object.keys(errors)).toEqual(['place', 'people-0-label', 'home-ceilingM']);
    expect(errors['home-ceilingM']).toMatch(/ceiling height/i);
  });

  it('builds bounds from core limits', () => {
    const household = sampleHousehold();
    const form = {
      ...household,
      routines: household.routines.map((r) => ({ ...r, durationMin: MAX_DURATION_MIN + 1 })),
    };
    const result = validateForm(form);
    const first = result.ok ? '' : (Object.values(result.error)[0] ?? '');
    expect(first).toContain(String(MAX_DURATION_MIN));
  });

  it.each([
    [['place'], 'place'],
    [['routines', 2, 'timing', 'latest'], 'routines-2-timing-latest'],
    [[], 'routines'],
  ] as const)('fieldId(%j) is %s', (path, id) => {
    expect(fieldId(path)).toBe(id);
  });
});

describe('validateForm: rules the schema states about a whole outing or the product', () => {
  /** A pinned clock (noon, 19 Nov 2026) so the reading-in-the-future rule is deterministic. */
  const NOON = new Date(2026, 10, 19, 12, 0);
  const TODAY = '2026-11-19';
  const base = sampleHousehold();
  const personId = base.people[0]?.id ?? 'p1';

  function withOuting(patch: Partial<Routine>): FormState {
    const routine: Routine = {
      id: 'r1',
      kind: 'walk',
      label: 'Walk',
      personIds: [personId],
      start: '18:00',
      durationMin: 40,
      timing: { kind: 'fixed' },
      mode: 'on-foot',
      distanceKm: 0,
      modeCanChange: true,
      ...patch,
    };
    return { ...base, people: [...base.people], routines: [routine] };
  }

  function errorsOf(form: FormState): Record<string, string> {
    const result = validateForm(form, NOON);
    return result.ok ? {} : { ...result.error };
  }

  const OUTING_CASES: readonly (readonly [Partial<Routine>, string, RegExp])[] = [
    [{ start: '23:30', durationMin: 60 }, 'routines-0-start', /before midnight/i],
    [
      { timing: { kind: 'flexible', earliest: '19:00', latest: '07:00' } },
      'routines-0-timing-earliest',
      /earliest start must not be after/i,
    ],
    [{ personIds: [personId, personId] }, 'routines-0-personIds', /each person once/i],
  ];

  it.each(OUTING_CASES)('puts the message for %j on %s', (patch, id, message) => {
    expect(errorsOf(withOuting(patch))[id]).toMatch(message);
  });

  it('refuses a place outside India on the place field, before anything else', () => {
    const london = { ...base.place, lat: 51.5, lon: -0.12 };
    const errors = errorsOf({ ...withOuting({}), place: london, people: [] });
    expect(Object.keys(errors)[0]).toBe('place');
    expect(errors['place']).toBe(FORM_OUTSIDE_INDIA_MESSAGE);
  });

  it.each([
    ['15:00', TODAY, 'reading-at'],
    ['11:30', TODAY, undefined],
    ['23:00', '2026-11-18', undefined],
  ] as const)('a reading at %s dated %s flags %s', (at, date, flagged) => {
    const reading = { kind: 'pm25', value: 200, date, at, source: 'cpcb-station' } as const;
    const errors = errorsOf({ ...withOuting({}), reading });
    expect(Object.keys(errors).find((id) => id.startsWith('reading'))).toBe(flagged);
    if (flagged !== undefined) expect(errors[flagged]).toBe(FUTURE_READING_MESSAGE);
  });
});
