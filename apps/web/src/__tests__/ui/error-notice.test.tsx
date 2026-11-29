/** The error notice: its text, announced as an alert, in the danger notice style. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ErrorNotice } from '../../components/ui/ErrorNotice';

describe('ErrorNotice', () => {
  it('shows its text as an alert in the danger notice style', () => {
    render(<ErrorNotice>The share link is damaged.</ErrorNotice>);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('The share link is damaged.');
    expect(alert).toHaveClass('notice', 'notice--error');
  });
});
