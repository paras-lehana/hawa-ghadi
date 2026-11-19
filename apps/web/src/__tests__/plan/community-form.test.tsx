/**
 * Responsibility: the community form filled in field by field — kind, name, households, share who
 * might switch, activities, how families travel now and what they could switch to, and the usual
 * trip — then an advisory built from those answers.
 * Boundary: the plan is core's own; the form is read back from the screen, as the organiser sees it.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { COMMUNITY_KINDS, TRAVEL_MODES } from '@hawa-ghadi/core/schemas';
import { CommunityTab } from '../../components/plan/community/CommunityTab';
import { renderAt } from '../helpers';
import { TODAY, planFor, sampleHousehold } from './plan-fixture';

const plan = planFor(sampleHousehold());

/** Replaces what a number field holds. */
async function enter(field: HTMLElement, text: string): Promise<void> {
  await userEvent.clear(field);
  await userEvent.type(field, text);
}

describe('the community form', () => {
  it('takes every answer and builds the advisory for that community', async () => {
    renderAt(<CommunityTab plan={plan} today={TODAY} />);
    const [, otherKind = 'school'] = COMMUNITY_KINDS;
    const [, otherMode = 'metro'] = TRAVEL_MODES;
    const modes = TRAVEL_MODES.slice(-2);

    const kind = screen.getByLabelText('What kind of community');
    await userEvent.selectOptions(kind, otherKind);
    expect(kind).toHaveValue(otherKind);

    await userEvent.type(screen.getByLabelText('Its name'), 'Hill View');
    await enter(screen.getByLabelText('Households'), '150');
    await enter(screen.getByLabelText('Share who might switch (%)'), '30');
    expect(screen.getByLabelText('Households')).toHaveValue(150);
    expect(screen.getByLabelText('Share who might switch (%)')).toHaveValue(30);

    const activities = screen.getByRole('group', { name: /outdoor activities/i });
    const boxes = within(activities).getAllByRole('checkbox');
    const before = boxes.map((box) => box.matches(':checked'));
    await userEvent.click(boxes[0] ?? document.body);
    expect(boxes[0]?.matches(':checked')).toBe(!before[0]);

    const now = screen.getByLabelText('Families travel now by');
    const next = screen.getByLabelText('They could switch to');
    await userEvent.selectOptions(now, modes[0] ?? otherMode);
    await userEvent.selectOptions(next, modes[1] ?? otherMode);
    expect(now).toHaveValue(modes[0]);
    expect(next).toHaveValue(modes[1]);
    await enter(screen.getByLabelText('Usual one-way trip (km)'), '8');
    expect(screen.getByLabelText('Usual one-way trip (km)')).toHaveValue(8);

    await userEvent.click(screen.getByRole('button', { name: 'Make the advisory' }));
    expect(await screen.findByRole('region', { name: /hill view/i })).toBeVisible();
  });
});
