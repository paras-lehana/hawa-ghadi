/** The icon toggle: named by its label, its pressed state exposed, and a click asks to toggle. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { IconToggle } from '../../components/ui/IconToggle';

describe('IconToggle', () => {
  it.each([true, false])('is named by its label and exposes pressed=%s', (pressed) => {
    render(<IconToggle label="Dark theme" icon="moon" pressed={pressed} onToggle={vi.fn()} />);
    const button = screen.getByRole('button', { name: 'Dark theme' });
    expect(button).toHaveAttribute('aria-pressed', String(pressed));
    expect(button).toHaveAttribute('title', 'Dark theme');
  });

  it('asks to toggle when clicked', async () => {
    const onToggle = vi.fn();
    render(
      <IconToggle label="Pause animations" icon="pause" pressed={false} onToggle={onToggle} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Pause animations' }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});
