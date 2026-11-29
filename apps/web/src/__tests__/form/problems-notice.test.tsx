/** The alert after a refused submit: nothing without problems, one counted sentence otherwise. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProblemsNotice } from '../../components/form/ProblemsNotice';

describe('ProblemsNotice', () => {
  it('says nothing while there are no problems', () => {
    const { container } = render(<ProblemsNotice count={0} />);
    expect(container).toBeEmptyDOMElement();
  });

  it.each([
    [1, 'One detail needs attention; the first is highlighted.'],
    [3, '3 details need attention; the first is highlighted.'],
  ])('announces %i problems in words', (count, sentence) => {
    render(<ProblemsNotice count={count} />);
    expect(screen.getByRole('alert').textContent).toBe(sentence);
  });
});
