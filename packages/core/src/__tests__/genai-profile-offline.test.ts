/**
 * Tests for the offline family reader.
 *
 * Responsibility: pin that the offline reader fills the browser case from AGENTS.md (place, people, outings, home), reads Devanagari, leaves out an outing with no time and asks, and produces a draft the schema accepts and the guard keeps unchanged. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import { guardProfileDraft, readProfileOffline } from '../genai/index.js';
import { profileDraftSchema } from '../schemas/api.js';
import { FAMILY } from './genai-fixtures.js';

describe('readProfileOffline on the Hinglish family', () => {
  const draft = readProfileOffline(FAMILY);

  it('reads the place, the people and what the words say about them', () => {
    expect(draft.placeQuery).toBe('Dwarka');
    expect(draft.people).toEqual([
      { label: 'Dadi', ageBand: '61-plus', conditions: ['asthma'] },
      { label: 'Beta', ageBand: '6-10', conditions: [] },
      { label: 'Me', ageBand: '16-60', conditions: [] },
    ]);
  });

  it('reads both outings with their times and modes, and asks what it cannot know', () => {
    expect(
      draft.routines.map(({ kind, start, mode, peopleLabels }) => [
        kind,
        start,
        mode,
        peopleLabels,
      ]),
    ).toEqual([
      ['school-run', '07:15', 'school-bus', ['Beta']],
      ['commute', '09:00', 'metro', ['Me']],
    ]);
    expect(draft.missing).toEqual(['How far is School run (km)?', 'How far is Commute (km)?']);
  });

  it('produces a draft the schema accepts and the guard keeps unchanged', () => {
    expect(profileDraftSchema.safeParse(draft).success).toBe(true);
    expect(guardProfileDraft(draft, FAMILY)).toEqual(draft);
  });

  it('reads Devanagari the same way', () => {
    const text = 'हम लखनऊ में रहते हैं। दादी को दमा है। बेटा 8 साल का, सुबह 7 बजे स्कूल बस।';
    const hindi = readProfileOffline(text);
    expect(hindi.placeQuery).toBe('लखनऊ');
    expect(hindi.people.map((person) => [person.ageBand, person.conditions])).toEqual([
      ['61-plus', ['asthma']],
      ['6-10', []],
    ]);
    expect(hindi.routines[0]).toMatchObject({
      kind: 'school-run',
      start: '07:00',
      mode: 'school-bus',
    });
  });

  it.each([
    ['Dadi ki sair, shaam 6 baje, flexible', 'walk', '18:00', true],
    ['Kabir ka cricket 5 pm, 2 km door', 'outdoor-play', '17:00', false],
  ])('reads a stay outing from "%s"', (text, kind, start, flexible) => {
    expect(readProfileOffline(text).routines[0]).toMatchObject({
      kind,
      start,
      flexible,
      mode: 'on-foot',
      distanceKm: 0,
    });
  });

  it('reads the home: fuel, habits, purifier and a rupee budget', () => {
    const home = readProfileOffline(
      'Chulha pe khana banta hai. Roz agarbatti aur kachhua coil. No purifier. Budget 1,500 rupees.',
    ).home;
    expect(home).toEqual({
      cooking: 'biomass',
      habits: ['incense', 'mosquito-coil'],
      purifier: false,
      budget: 'under-2000',
    });
  });

  it.each([
    ['Ghar Lucknow ke paas hai', 'Lucknow'],
    ['Humara ghar Gurgaon ke paas hai', 'Gurugram'],
    ['Aap kahan rehte ho', undefined],
  ])('finds a city named without a living verb in %j', (text, place) => {
    expect(readProfileOffline(text).placeQuery).toBe(place);
  });

  it('keeps a distance written after a comma with the outing it belongs to', () => {
    const draft = readProfileOffline('I walk to the market at 6 pm, 2 km');
    expect(draft.routines[0]).toMatchObject({
      kind: 'errand',
      start: '18:00',
      mode: 'on-foot',
      distanceKm: 2,
    });
    expect(draft.missing).toEqual([]);
  });

  it('leaves out an outing with no time and asks for it', () => {
    const draftWithoutTime = readProfileOffline('Main office jaata hoon metro se.');
    expect(draftWithoutTime.routines).toEqual([]);
    expect(draftWithoutTime.missing).toContain('Start time for Commute');
  });
});
