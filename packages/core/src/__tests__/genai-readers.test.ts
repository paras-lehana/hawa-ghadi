/**
 * Tests for the deterministic readers.
 *
 * Responsibility: pin clock times, age bands, durations, distances and budgets read from a phrase, including the cases that must not count as a time. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import {
  ageBandIn,
  budgetIn,
  clockTimesIn,
  distanceIn,
  durationIn,
  fragmentsOf,
  lookup,
  lookupAll,
  quoteKey,
} from '../genai/readers.js';

describe('readers', () => {
  it.each([
    ['school bus 7:15 pe', ['07:15']],
    ['Main office jaata hoon 9 baje', ['09:00']],
    ['subah 7 baje', ['07:00']],
    ['shaam 6 baje', ['18:00']],
    ['12 pm lunch', ['12:00']],
    ['12 am', ['00:00']],
    ['at 5', ['17:00']],
    ['Beta 8 saal ka, 2 km', []],
    ['25:00 aur 7:75', []],
  ])('reads clock times in %j', (text, expected) => expect(clockTimesIn(text)).toEqual(expected));

  it.each([
    ['6 mahine ka', 'under-1'],
    ['11 months old', 'under-1'],
    ['18 mahine ka', '1-5'],
    ['24 months', '1-5'],
    ['3 years', '1-5'],
    ['8 saal', '6-10'],
    ['14 yrs', '11-15'],
    ['70 saal', '61-plus'],
  ])('reads the age band in %j', (text, band) => expect(ageBandIn(text)).toBe(band));

  it('reads durations, distances and budgets within the contract bounds', () => {
    expect([
      durationIn('20 minute'),
      durationIn('2 ghante'),
      durationIn('900 min'),
      durationIn('walk'),
    ]).toEqual([20, 120, 600, undefined]);
    expect([distanceIn('12 km'), distanceIn('500 km'), distanceIn('paas')]).toEqual([
      12,
      80,
      undefined,
    ]);
    expect([
      budgetIn('no spend'),
      budgetIn('budget ₹2,000'),
      budgetIn('kharch 50000 tak'),
      budgetIn('2000'),
    ]).toEqual(['no-spend', 'under-2000', 'any', undefined]);
  });
});

describe('fragments and lookups', () => {
  it('splits at sentence ends, commas outside digit groups, "aur" and "and"', () => {
    expect(fragmentsOf('Dadi 70 saal, ₹2,000 budget aur beta 8 saal. Walk and play')).toEqual([
      'Dadi 70 saal',
      '₹2,000 budget',
      'beta 8 saal',
      'Walk',
      'play',
    ]);
  });

  it('folds a fragment into the one before it when asked, keeping an exact slice of the text', () => {
    const joins = (_previous: string, next: string): boolean => next.includes('baje');
    expect(fragmentsOf('Dadi ki sair, shaam 6 baje', joins)).toEqual([
      'Dadi ki sair, shaam 6 baje',
    ]);
  });

  it('looks up the first match, every match, or nothing', () => {
    const table = [
      [/a/, 'first'],
      [/b/, 'second'],
      [/a/, 'first'],
    ] as const;
    expect([lookup(table, 'ab'), lookup(table, 'zz')]).toEqual(['first', undefined]);
    expect(lookupAll(table, 'ab')).toEqual(['first', 'second']);
  });

  it('makes one match key for the same words in different spellings', () => {
    expect(quoteKey('  DADI, ko... asthma!! ')).toBe('dadi ko asthma');
  });
});
