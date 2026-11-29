/**
 * Script detection for text the app did not write: a mostly Devanagari text reads as Hindi, and
 * mixed text cuts into Hindi and other runs that join back to the original.
 */
import { describe, expect, it } from 'vitest';
import { langOf, scriptRuns } from '../../lib/language';

describe('langOf', () => {
  it.each([
    ['दादी को दमा है', 'hi'],
    ['लखनऊ', 'hi'],
    ['आज का एक्यूआई अनुमान 166 है, पीएम 2.5 मुख्य है', 'hi'],
    ['Hum Dwarka mein rehte hain', undefined],
    ['Hawa Ghadi (हवा घड़ी) plans your day around the cleanest hours', undefined],
    ['', undefined],
    ['14:00–16:00', undefined],
  ])('reads %j as %s', (text, expected) => {
    expect(langOf(text)).toBe(expected);
  });
});

describe('scriptRuns', () => {
  it('cuts mixed text into Hindi and other runs that join back to the original', () => {
    const text = 'Hawa Ghadi (हवा घड़ी), the air clock';
    const runs = scriptRuns(text);
    expect(runs).toEqual([
      { text: 'Hawa Ghadi (', hindi: false },
      { text: 'हवा घड़ी', hindi: true },
      { text: '), the air clock', hindi: false },
    ]);
    expect(runs.map((run) => run.text).join('')).toBe(text);
  });

  it('returns no runs for empty text and one run for text in one script', () => {
    expect(scriptRuns('')).toEqual([]);
    expect(scriptRuns('cleanest hours')).toEqual([{ text: 'cleanest hours', hindi: false }]);
  });
});
