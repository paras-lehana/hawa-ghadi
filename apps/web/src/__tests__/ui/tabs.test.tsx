/**
 * Responsibility: the WAI-ARIA tabs pattern — roles and wiring, roving tabindex, Arrow keys
 * (wrapping), Home and End, panels mounted on first visit and then kept.
 * Boundary: a controlled harness; the plan page's own tabs are tested with the plan.
 */
import { type ReactElement, useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tabs, tabElementId, tabPanelId } from '../../components/ui/Tabs';

const IDS = ['clock', 'indoor', 'swaps'] as const;

function Harness(): ReactElement {
  const [selected, setSelected] = useState<string>('clock');
  return (
    <Tabs
      idPrefix="plan"
      label="Plan sections"
      selectedId={selected}
      onSelect={setSelected}
      items={IDS.map((id) => ({ id, label: id, panel: <input aria-label={`${id} note`} /> }))}
    />
  );
}

describe('Tabs', () => {
  it('wires tabs to panels and shows only the selected one', () => {
    render(<Harness />);
    const tab = screen.getByRole('tab', { name: 'clock' });
    expect(tab).toHaveAttribute('id', tabElementId('plan', 'clock'));
    expect(tab).toHaveAttribute('aria-controls', tabPanelId('plan', 'clock'));
    expect(screen.getByRole('tabpanel')).toHaveAttribute(
      'aria-labelledby',
      tabElementId('plan', 'clock'),
    );
    expect(screen.getAllByRole('tab').map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });

  it.each([
    ['{ArrowRight}', 'indoor'],
    ['{ArrowLeft}', 'swaps'],
    ['{End}', 'swaps'],
    ['{ArrowRight}{ArrowRight}{ArrowRight}', 'clock'],
    ['{End}{Home}', 'clock'],
  ])('%s selects and focuses %s', async (keys, expected) => {
    render(<Harness />);
    screen.getByRole('tab', { name: 'clock' }).focus();
    await userEvent.keyboard(keys);
    const tab = screen.getByRole('tab', { name: expected });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(tab).toHaveFocus();
  });

  it('keeps a visited panel mounted, so typed work survives switching', async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText('clock note'), 'walk at 3');
    await userEvent.click(screen.getByRole('tab', { name: 'indoor' }));
    await userEvent.click(screen.getByRole('tab', { name: 'clock' }));
    expect(screen.getByLabelText('clock note')).toHaveValue('walk at 3');
  });
});
