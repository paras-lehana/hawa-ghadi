/** Sending the reader to a field: focused, scrolled with the reader's motion setting, glowing. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { focusField } from '../../components/form/focus-field';

describe('focusField', () => {
  it('focuses the field and makes its frame glow for three seconds', () => {
    vi.useFakeTimers();
    render(
      <div className="field">
        <input id="people-0-label" aria-label="Name" />
      </div>,
    );
    const input = screen.getByLabelText('Name');
    focusField('people-0-label');
    expect(input).toHaveFocus();
    const frame = input.closest('.field');
    expect(frame).toHaveClass('field--attention');
    vi.advanceTimersByTime(3000);
    expect(frame).not.toHaveClass('field--attention');
  });

  it('scrolls smoothly when the reader has not asked for less motion', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    render(<input id="place" aria-label="Place" />);
    const input = screen.getByLabelText('Place');
    const scrollIntoView = vi.fn();
    input.scrollIntoView = scrollIntoView;
    focusField('place');
    expect(scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });
    expect(input).toHaveClass('field--attention');
  });

  it('does nothing for an id that is not on the page', () => {
    expect(() => focusField('nowhere')).not.toThrow();
  });
});
