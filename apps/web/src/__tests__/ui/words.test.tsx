/** Hindi in shown text is marked lang="hi", and the visible text never changes. */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Words } from '../../components/ui/Words';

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
