/**
 * Responsibility: one outing edited the way a family edits it, field by field — kind, name, who
 * goes, start, minutes, how it is done, distance, "we could travel another way", and a movable
 * time with its earliest and latest start — then removed.
 * Boundary: HomePage renders the outings section; each field is read back from the screen, so the
 * test sees what the family sees, not component state.
 */
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ROUTINE_KINDS, TRAVEL_MODES } from '@hawa-ghadi/core/schemas';
import { HomePage } from '../../pages/HomePage';
import { renderAt } from '../helpers';

/** Opens the form, adds a commute (core's defaults) and returns the outings section. */
async function withCommute(): Promise<HTMLElement> {
  renderAt(<HomePage />);
  const outings = screen.getByRole('region', { name: /your outings/i });
  await userEvent.selectOptions(
    within(outings).getByRole('combobox', { name: /add an outing/i }),
    'commute',
  );
  await userEvent.click(within(outings).getByRole('button', { name: /add commute/i }));
  return outings;
}

/** A checkbox flips when clicked and flips back when clicked again, whatever it started as. */
async function expectToFlip(box: HTMLElement): Promise<void> {
  const before = box.matches(':checked');
  await userEvent.click(box);
  expect(box.matches(':checked')).toBe(!before);
  await userEvent.click(box);
  expect(box.matches(':checked')).toBe(before);
}

describe('one outing in the form', () => {
  it('edits every field and shows each change back', async () => {
    const outings = await withCommute();
    const [, otherKind = 'walk'] = ROUTINE_KINDS;
    const [, otherMode = 'walk'] = TRAVEL_MODES;

    const kind = within(outings).getByRole('combobox', { name: /kind of outing/i });
    await userEvent.selectOptions(kind, otherKind);
    expect(kind).toHaveValue(otherKind);

    await userEvent.type(
      within(outings).getByRole('textbox', { name: /name it/i }),
      'Evening walk',
    );
    expect(within(outings).getByRole('heading', { name: 'Evening walk' })).toBeInTheDocument();

    const start = within(outings).getByLabelText(/usual start/i);
    fireEvent.change(start, { target: { value: '18:30' } });
    expect(start).toHaveValue('18:30');

    const minutes = within(outings).getByRole('spinbutton', { name: /minutes outside/i });
    await userEvent.clear(minutes);
    await userEvent.type(minutes, '45');
    expect(minutes).toHaveValue(45);

    const mode = within(outings).getByRole('combobox', { name: /how it is done/i });
    await userEvent.selectOptions(mode, otherMode);
    expect(mode).toHaveValue(otherMode);

    const distance = within(outings).getByRole('spinbutton', { name: /distance one way/i });
    await userEvent.clear(distance);
    await userEvent.type(distance, '2.5');
    expect(distance).toHaveValue(2.5);

    await expectToFlip(within(outings).getByRole('checkbox', { name: /travel another way/i }));
  });

  it('says who goes by ticking the people of the household', async () => {
    const outings = await withCommute();
    const who = within(outings).getByRole('group', { name: /who goes/i });
    await expectToFlip(within(who).getAllByRole('checkbox')[0] ?? document.body);
  });

  it('opens an earliest and latest start when the time can move, and closes them again', async () => {
    const outings = await withCommute();
    expect(within(outings).queryByLabelText(/earliest start/i)).not.toBeInTheDocument();
    const movable = within(outings).getByRole('checkbox', { name: /time can move/i });
    await userEvent.click(movable);

    const earliest = within(outings).getByLabelText(/earliest start/i);
    const latest = within(outings).getByLabelText(/latest start/i);
    fireEvent.change(earliest, { target: { value: '07:15' } });
    fireEvent.change(latest, { target: { value: '09:45' } });
    expect(earliest).toHaveValue('07:15');
    expect(latest).toHaveValue('09:45');

    await userEvent.click(movable);
    expect(within(outings).queryByLabelText(/earliest start/i)).not.toBeInTheDocument();
  });

  it('removes the outing', async () => {
    const outings = await withCommute();
    expect(within(outings).getByRole('heading', { name: /outing 1/i })).toBeInTheDocument();
    await userEvent.click(within(outings).getByRole('button', { name: /remove outing 1/i }));
    expect(within(outings).queryByRole('heading', { name: /outing 1/i })).not.toBeInTheDocument();
  });
});
