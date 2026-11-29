/** The panel list: an ordered list of titled panels, in order, with its own class. */
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PanelList } from '../../components/ui/PanelList';

const PANELS = [
  ['The forecast', 'The hourly air forecast for your place.'],
  ['Code decides', 'Tested rules rank the hours.'],
] as const;

describe('PanelList', () => {
  it('puts a panel’s picture above its title when it has one', () => {
    render(
      <PanelList
        className="steps"
        panels={[['The forecast', 'Hourly air.', <svg key="art" data-testid="art" />]]}
      />,
    );
    const item = screen.getByRole('listitem');
    expect(item.firstElementChild).toBe(screen.getByTestId('art'));
    expect(within(item).getByRole('heading', { level: 3 })).toHaveTextContent('The forecast');
  });

  it('lists each panel with its title and text, in order', () => {
    render(<PanelList className="method" panels={PANELS} />);
    const list = screen.getByRole('list');
    expect(list.tagName).toBe('OL');
    expect(list).toHaveClass('plain-list', 'method');
    const items = within(list).getAllByRole('listitem');
    expect(
      items.map((item) => within(item).getByRole('heading', { level: 3 }).textContent),
    ).toEqual(['The forecast', 'Code decides']);
    expect(items.map((item) => item.querySelector('p')?.textContent)).toEqual([
      'The hourly air forecast for your place.',
      'Tested rules rank the hours.',
    ]);
  });
});
