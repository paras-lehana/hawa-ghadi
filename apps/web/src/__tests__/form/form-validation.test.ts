/**
 * Validation mapped to field ids with family-facing messages built from core's limits, including
 * the rules core states about a whole outing and the checks the product adds on top.
 */
import { describe, expect, it } from 'vitest';
import { MAX_DURATION_MIN, type Routine } from '@hawa-ghadi/core/schemas';
import { type FormState, emptyForm } from '../../components/form/form-state';
import {
  FUTURE_READING_MESSAGE,
  fieldId,
  validateForm,
} from '../../components/form/form-validation';
import { FORM_OUTSIDE_INDIA_MESSAGE } from '../../lib/geo';
import { sampleHousehold } from '../helpers';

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
  /** A pinned clock (noon in India, 19 Nov 2026) so the reading-in-the-future rule is deterministic. */
  const NOON = new Date(Date.UTC(2026, 10, 19, 6, 30));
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

  it('shows only the first rule an outing breaks, on its field', () => {
    const errors = errorsOf(
      withOuting({
        start: '23:30',
        durationMin: 60,
        timing: { kind: 'flexible', earliest: '23:00', latest: '22:00' },
      }),
    );
    expect(Object.keys(errors)).toEqual(['routines-0-start']);
    expect(errors['routines-0-start']).toMatch(/before midnight/i);
  });

  it('shows a rule about the whole household on the outings section', () => {
    const errors = errorsOf(withOuting({ personIds: ['nobody'] }));
    expect(errors['routines']).toMatch(/people from the household/i);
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
