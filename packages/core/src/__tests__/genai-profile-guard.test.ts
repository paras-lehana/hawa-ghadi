/**
 * Tests for the profile quote guard.
 *
 * Responsibility: pin that an ungrounded field is dropped, quotes are found across case, punctuation and Unicode forms, numbers and times are re-read by code from the quote, and the Hinglish table decides conditions, fuels, habits and budget. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import { guardProfileDraft } from '../genai/index.js';
import { quoteKey } from '../genai/readers.js';
import type { ProfileDraft } from '../schemas/api.js';
import { FAMILY } from './genai-fixtures.js';

const draftOf = (patch: Partial<ProfileDraft>): ProfileDraft => ({
  people: [],
  routines: [],
  quotes: [],
  missing: [],
  ...patch,
});
const routineOf = (
  patch: Partial<ProfileDraft['routines'][number]>,
): ProfileDraft['routines'][number] => ({
  kind: 'school-run',
  label: 'School run',
  peopleLabels: [],
  start: '08:00',
  durationMin: 30,
  mode: 'school-bus',
  distanceKm: 0,
  flexible: true,
  ...patch,
});

describe('guardProfileDraft', () => {
  const quote = (field: string, value: string, text: string): ProfileDraft['quotes'][number] => ({
    field,
    value,
    quote: text,
  });

  it('drops a field whose quote is not in the text, and says what is missing', () => {
    const guarded = guardProfileDraft(
      draftOf({
        placeQuery: 'Mumbai',
        people: [{ label: 'Chacha', ageBand: '16-60', conditions: [] }],
        quotes: [
          quote('place', 'Mumbai', 'Mumbai mein rehte'),
          quote('person:Chacha', '16-60', 'Chacha 40 saal ke'),
        ],
        missing: ['Which room is the bedroom?'],
      }),
      FAMILY,
    );
    expect(guarded).toMatchObject({ people: [], routines: [], quotes: [] });
    expect(guarded.placeQuery).toBeUndefined();
    expect(guarded.missing).toEqual([
      'Where you live (city or area)',
      'Who is in the family (age, and any lung or heart condition)',
      'Daily outings (school, work, walks) with start times',
      'Which room is the bedroom?',
    ]);
  });

  it('finds quotes across case, punctuation and Unicode forms', () => {
    const decomposed = 'Dadi ko asthma hai'.normalize('NFD');
    for (const text of ['DADI ko ASTHMA hai!!', decomposed, 'dadi, ko... asthma hai']) {
      const guarded = guardProfileDraft(
        draftOf({
          people: [{ label: 'Dadi', ageBand: '61-plus', conditions: [] }],
          quotes: [quote('person:Dadi', '61-plus', text)],
        }),
        FAMILY,
      );
      expect(guarded.people).toHaveLength(1);
    }
    expect(quoteKey('इंतज़ाम, ७ बजे!')).toBe(quoteKey('इंतजाम 7 बजे'));
  });

  it('re-reads times, durations, distances and ages from the quote, not the model', () => {
    const text = 'Beta 8 saal ka, school bus 7:15 pe, 20 minute, 6 km';
    const guarded = guardProfileDraft(
      draftOf({
        people: [{ label: 'Beta', ageBand: '16-60', conditions: ['heart'] }],
        routines: [routineOf({ peopleLabels: ['Beta', 'Ghost'], durationMin: 90, distanceKm: 40 })],
        quotes: [
          quote('person:Beta', '16-60', 'Beta 8 saal ka'),
          quote('routine:School run', 'school-run', 'school bus 7:15 pe, 20 minute, 6 km'),
        ],
      }),
      text,
    );
    expect(guarded.people).toEqual([{ label: 'Beta', ageBand: '6-10', conditions: [] }]);
    expect(guarded.routines[0]).toMatchObject({
      start: '07:15',
      durationMin: 20,
      distanceKm: 6,
      peopleLabels: ['Beta'],
      flexible: false,
    });
  });

  it('drops an outing whose time the family never wrote, and asks', () => {
    const guarded = guardProfileDraft(
      draftOf({
        routines: [routineOf({ start: '10:00' })],
        quotes: [quote('routine:School run', 'school-run', 'school bus')],
      }),
      'school bus',
    );
    expect(guarded.routines).toEqual([]);
    expect(guarded.missing).toContain('Start time for School run');
  });

  it('keeps a start the model chose among several written times, and an outing that stays put on foot', () => {
    const text = 'Walk 6 am ya 7 am, jab chahe';
    const guarded = guardProfileDraft(
      draftOf({
        routines: [
          routineOf({ kind: 'walk', label: 'Walk', start: '07:00', mode: 'metro', distanceKm: 5 }),
        ],
        quotes: [quote('routine:Walk', 'walk', text)],
      }),
      text,
    );
    expect(guarded.routines[0]).toMatchObject({
      start: '07:00',
      mode: 'on-foot',
      distanceKm: 0,
      flexible: true,
    });
  });

  it('lets the table, not the model, decide fuel, purifier, habits and budget', () => {
    const text =
      'Chulha jalta hai, purifier nahi hai, agarbatti roz, budget 8000 rupaye, khidki leaky';
    const guarded = guardProfileDraft(
      draftOf({
        home: {
          cooking: 'lpg',
          purifier: true,
          habits: ['candles'],
          budget: 'any',
          windowSeal: 'well-sealed',
        },
        quotes: [
          quote('home.cooking', 'lpg', 'Chulha jalta hai'),
          quote('home.purifier', 'true', 'purifier nahi hai'),
          quote('home.habits', 'candles', 'agarbatti roz'),
          quote('home.budget', 'any', 'budget 8000 rupaye'),
          quote('home.windowSeal', 'well-sealed', 'khidki leaky'),
        ],
      }),
      text,
    );
    expect(guarded.home).toEqual({
      cooking: 'biomass',
      purifier: false,
      habits: ['incense'],
      budget: 'under-10000',
      windowSeal: 'leaky',
    });
    expect(guarded.quotes).toHaveLength(5);
  });
});
