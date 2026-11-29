/** The line icons: decorative, drawn from the path table, and set on a round tint when asked. */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Icon } from '../../components/ui/Icon';

describe('Icon', () => {
  it('is hidden from assistive technology, because the words beside it carry the meaning', () => {
    const { container } = render(<Icon name="clock" />);
    const svg = container.querySelector('svg');
    expect(svg).toHaveAttribute('aria-hidden', 'true');
    expect(svg).toHaveAttribute('class', 'icon');
    expect(svg?.querySelector('path')?.getAttribute('d')).toMatch(/^M12 3\.5/);
  });

  it('sits on a round tint as a badge when a list point asks for it', () => {
    const { container } = render(<Icon name="gauge" badge />);
    expect(container.querySelector('svg')).toHaveAttribute('class', 'icon icon--badge');
  });
});
