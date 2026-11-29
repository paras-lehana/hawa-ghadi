/**
 * Responsibility: Hindi text the app did not write is marked lang="hi" — the whole text when it is
 * mostly Devanagari, each Hindi run otherwise — and the visible text never changes.
 * Boundary: the pure helpers and the Words component; the components that use it are tested elsewhere.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Words } from '../../components/ui/Words';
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

describe('Words', () => {
  it('marks a mostly Hindi text as one lang="hi" span and keeps its text', () => {
    const { container } = render(<Words text="दादी को दमा है" />);
    expect(container.innerHTML).toBe('<span lang="hi">दादी को दमा है</span>');
  });

  it('marks only the Hindi words inside an English sentence', () => {
    const { container } = render(<Words text="Hawa Ghadi (हवा घड़ी) plans your day" />);
    expect(container.querySelectorAll('[lang="hi"]')).toHaveLength(1);
    expect(container.textContent).toBe('Hawa Ghadi (हवा घड़ी) plans your day');
  });
});
