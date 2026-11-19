/**
 * Tests for the API contracts and the plan contract.
 *
 * Responsibility: request bodies enforce their bounds and clean typed text, the model's profile
 * draft and Ask reply are strict, the plan the engine builds for every sample parses, and an
 * invalid plan is rejected. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import * as schemas from '../schemas/index.js';
import { SAMPLES } from '../domain/samples.js';
import { dwarka, planOf } from './helpers.js';

const accepts = (
  schema: { safeParse: (value: unknown) => { success: boolean } },
  value: unknown,
): boolean => schema.safeParse(value).success;
const household = dwarka();
const provenance = { mode: 'offline', models: [], latencyMs: 1, steps: [] };

describe('request bodies', () => {
  it.each([
    [schemas.placesQuerySchema, { q: 'Lucknow' }, true],
    [schemas.placesQuerySchema, { q: 'x'.repeat(81) }, false],
    [schemas.placesQuerySchema, { q: '  ' }, false],
    [schemas.placesQuerySchema, { q: 'Lucknow', extra: 1 }, false],
    [schemas.airQuerySchema, { lat: '28.6', lon: '77.2' }, true],
    [schemas.airQuerySchema, { lat: '91', lon: '77.2' }, false],
    [schemas.airQuerySchema, { lat: '28.6', lon: '181' }, false],
    [schemas.airQuerySchema, { lat: 'north', lon: '77.2' }, false],
    [
      schemas.readProfileRequestSchema,
      { text: 'x'.repeat(schemas.MAX_DESCRIPTION_CHARS), language: 'hi' },
      true,
    ],
    [
      schemas.readProfileRequestSchema,
      { text: 'x'.repeat(schemas.MAX_DESCRIPTION_CHARS + 1), language: 'hi' },
      false,
    ],
    [schemas.readProfileRequestSchema, { text: 'Hum Delhi mein', language: 'ta' }, false],
    [
      schemas.askRequestSchema,
      { household, today: '2026-11-19', question: 'Best time?', history: [] },
      true,
    ],
    [
      schemas.askRequestSchema,
      {
        household,
        today: '2026-11-19',
        question: 'x'.repeat(schemas.MAX_QUESTION_CHARS + 1),
        history: [],
      },
      false,
    ],
    [
      schemas.askRequestSchema,
      {
        household,
        today: '2026-11-19',
        question: 'Hi',
        history: Array.from({ length: schemas.MAX_ASK_TURNS + 1 }, () => ({
          role: 'user',
          text: 'a',
        })),
      },
      false,
    ],
    [
      schemas.askRequestSchema,
      { household, today: '19-11-2026', question: 'Hi', history: [] },
      false,
    ],
  ])('%#', (schema, body, expected) => expect(accepts(schema, body)).toBe(expected));

  it('redacts a phone number in a question and a place query', () => {
    expect(schemas.placesQuerySchema.parse({ q: 'Dwarka 9876543210' }).q).toBe('Dwarka [PHONE]');
    expect(
      schemas.askRequestSchema.parse({
        household,
        today: '2026-11-19',
        question: 'Call 9876543210?',
        history: [],
      }).question,
    ).toBe('Call [PHONE]?');
  });
});

describe('what the model returns', () => {
  const draft = { people: [], routines: [], quotes: [], missing: [] };
  const routine = {
    kind: 'walk',
    label: 'Walk',
    peopleLabels: [],
    start: '07:00',
    durationMin: 30,
    mode: 'on-foot',
    distanceKm: 0,
    flexible: true,
  };

  it.each([
    ['an empty draft', draft, true],
    ['an unknown key', { ...draft, extra: 1 }, false],
    ['a routine with a good start', { ...draft, routines: [routine] }, true],
    ['a routine with a bad start', { ...draft, routines: [{ ...routine, start: '7am' }] }, false],
    ['a 4-minute outing', { ...draft, routines: [{ ...routine, durationMin: 4 }] }, false],
    [
      'a distance beyond a daily trip',
      { ...draft, routines: [{ ...routine, distanceKm: 81 }] },
      false,
    ],
    [
      'an unknown age band',
      { ...draft, people: [{ label: 'A', ageBand: '30', conditions: [] }] },
      false,
    ],
    [
      '41 quotes',
      {
        ...draft,
        quotes: Array.from({ length: 41 }, () => ({ field: 'f', value: 'v', quote: 'q' })),
      },
      false,
    ],
    ['nine missing questions', { ...draft, missing: Array.from({ length: 9 }, () => 'q') }, false],
  ])('profile draft: %s', (_name, value, expected) =>
    expect(accepts(schemas.profileDraftSchema, value)).toBe(expected),
  );

  it.each([
    ['an answer', { kind: 'answer', answer: 'Yes.', provenance }, true],
    [
      'a proposal',
      {
        kind: 'proposal',
        answer: 'Move it.',
        proposal: { summary: 'Move', routineId: 'r1', start: '15:00' },
        provenance,
      },
      true,
    ],
    ['an unknown kind', { kind: 'chat', answer: 'Yes.', provenance }, false],
    ['an empty answer', { kind: 'answer', answer: '', provenance }, false],
    [
      'a proposal with a bad mode',
      {
        kind: 'proposal',
        answer: 'x',
        proposal: { summary: 's', routineId: 'r1', mode: 'teleport' },
        provenance,
      },
      false,
    ],
    ['no provenance', { kind: 'answer', answer: 'Yes.' }, false],
  ])('ask reply: %s', (_name, value, expected) =>
    expect(accepts(schemas.askResponseSchema, value)).toBe(expected),
  );

  it('explain reply: one to five paragraphs', () => {
    const paragraphs = (count: number): unknown => ({
      paragraphs: Array.from({ length: count }, () => 'Air is poor.'),
      provenance,
    });
    expect(
      [0, 1, schemas.MAX_EXPLAIN_PARAGRAPHS, schemas.MAX_EXPLAIN_PARAGRAPHS + 1].map((count) =>
        accepts(schemas.explainResponseSchema, paragraphs(count)),
      ),
    ).toEqual([false, true, true, false]);
  });
});

describe('householdPlanSchema', () => {
  it.each(SAMPLES.map((sample) => [sample.id, sample.household] as const))(
    'accepts the engine plan for %s',
    (_id, sample) => {
      const plan = planOf(sample);
      expect(schemas.householdPlanSchema.safeParse(plan).success).toBe(true);
      expect(plan.days.map((day) => day.day)).toEqual(schemas.PLAN_DAYS.slice(0, plan.days.length));
    },
  );

  it('rejects a plan with a missing field, an unordered range or a decision with nobody on it', () => {
    const plan = planOf(household);
    const [decision] = plan.decisions;
    expect(accepts(schemas.householdPlanSchema, { ...plan, disclaimer: undefined })).toBe(false);
    expect(
      accepts(schemas.householdPlanSchema, {
        ...plan,
        ledger: { ...plan.ledger, breatheLessUgPerWeek: { low: 3, mid: 2, high: 1 } },
      }),
    ).toBe(false);
    expect(
      accepts(schemas.householdPlanSchema, {
        ...plan,
        decisions: [{ ...decision, perPerson: [] }],
      }),
    ).toBe(false);
    expect(
      accepts(schemas.householdPlanSchema, { ...plan, hours: [{ ...plan.hours[0], aqi: 501 }] }),
    ).toBe(false);
  });
});
