/**
 * Responsibility: the Indoor and Swaps tabs as a family uses them: the airing slots, the purifier
 * verdict, a carbon-monoxide warning for a coal angithi, ticking swaps (one per group) with the
 * weekly totals announced, and the whole-plan ledger. Boundary: plans are core's own, built from
 * the sample household (a variant with an angithi for the warning); nothing is stubbed.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { IndoorTab } from '../../components/plan/indoor/IndoorTab';
import { SwapsTab } from '../../components/plan/swaps/SwapsTab';
import { rankSwaps } from '../../lib/plan/swap-totals';
import { AIRING_NOTE, PURIFIER_WORDS } from '../../lib/plan/words';
import { renderAt } from '../helpers';
import { planFor, sampleHousehold } from './plan-fixture';

const household = sampleHousehold();
const plan = planFor(household);

describe('Indoor tab', () => {
  it('names the airing slots, the purifier verdict and the filter to build', () => {
    renderAt(<IndoorTab plan={plan} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Indoor air' })).toBeVisible();
    expect(screen.getByText(AIRING_NOTE)).toBeVisible();
    expect(
      screen.getByText(new RegExp(PURIFIER_WORDS[plan.indoor.purifierStatus]), {
        selector: 'strong',
      }),
    ).toBeVisible();
    const filter = screen.getByRole('link', { name: /how to build one/i });
    expect(filter.getAttribute('href')).toMatch(
      /^https:\/\/www\.youtube\.com\/results\?search_query=/,
    );
    expect(filter).toHaveAttribute('rel', 'noreferrer noopener');
  });

  it('shows no carbon-monoxide warning without a coal or kerosene habit', () => {
    renderAt(<IndoorTab plan={plan} />);
    expect(screen.queryByText(/carbon monoxide warning/i)).not.toBeInTheDocument();
  });

  it('puts a carbon-monoxide warning first when the family burns coal indoors', () => {
    const burning = {
      ...household,
      home: { ...household.home, habits: ['coal-angithi' as const] },
    };
    renderAt(<IndoorTab plan={planFor(burning)} />);
    const warning = screen
      .getByText(/carbon monoxide warning: coal angithi/i)
      .closest('[role="note"]');
    if (!(warning instanceof HTMLElement)) throw new Error('the warning is a labelled note');
    expect(warning).toHaveClass('notice--error');
    expect(within(warning).getByText(/carbon monoxide can kill/i)).toBeVisible();
    expect(screen.getByText(/carbon monoxide risk/i)).toBeVisible();
  });
});

describe('Swaps tab', () => {
  const swaps = rankSwaps(plan.swaps);

  it('lists the swaps best first with all four ledger lines and an honest empty what-if', () => {
    renderAt(<SwapsTab plan={plan} budget={household.home.budget} />);
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(swaps.length);
    expect(screen.getByText('Nothing ticked yet.')).toBeVisible();
    expect(screen.getAllByText(/Breathe less:/).length).toBeGreaterThan(swaps.length - 1);
    expect(screen.getAllByText(/Money:/).length).toBeGreaterThan(0);
    expect(screen.getByRole('heading', { name: /whole plan, per week/i })).toBeVisible();
  });

  it('explains an empty list: with nothing to spend, swaps that cost money are hidden', () => {
    const none = { ...plan, swaps: [] };
    renderAt(<SwapsTab plan={none} budget="no-spend" />);
    expect(screen.getByText(/swaps that cost money are hidden/i)).toBeVisible();
    expect(screen.getByText(/What you can spend on cleaner air/)).toBeVisible();
  });

  it('keeps the plain message for an empty list when money is not the reason', () => {
    renderAt(<SwapsTab plan={{ ...plan, swaps: [] }} budget="any" />);
    expect(screen.getByText(/No swaps apply to your household yet/i)).toBeVisible();
    expect(screen.queryByText(/cost money are hidden/i)).not.toBeInTheDocument();
  });

  it('updates the announced weekly totals as swaps are ticked and cleared', async () => {
    renderAt(<SwapsTab plan={plan} budget={household.home.budget} />);
    const status = screen.getByRole('status');
    const [first] = screen.getAllByRole('checkbox');
    if (first === undefined) throw new Error('the sample plan has swaps');
    await userEvent.click(first);
    expect(first).toBeChecked();
    expect(status).toHaveTextContent('1 swap ticked');
    expect(status).toHaveTextContent(/Breathe less:/);
    expect(status).toHaveAttribute('aria-live', 'polite');
    await userEvent.click(first);
    expect(status).toHaveTextContent('Nothing ticked yet.');
  });

  it('lets only one swap of a group stay ticked', async () => {
    const [lead] = swaps;
    if (lead === undefined) throw new Error('the sample plan has swaps');
    const rival = { ...lead, id: `${lead.id}-rival`, title: 'A rival way' };
    renderAt(<SwapsTab plan={{ ...plan, swaps: [lead, rival] }} budget={household.home.budget} />);
    const [one, two] = screen.getAllByRole('checkbox');
    if (one === undefined || two === undefined) throw new Error('two swaps expected');
    await userEvent.click(one);
    await userEvent.click(two);
    expect(one).not.toBeChecked();
    expect(two).toBeChecked();
    expect(screen.getByRole('status')).toHaveTextContent('1 swap ticked');
  });
});
