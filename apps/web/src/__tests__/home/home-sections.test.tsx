/**
 * The home page's story sections: how it works in three counted steps, the plan preview in the
 * plan's tab order, and the timing facts with a link to each one's source on About (and no link
 * for a source the register does not hold).
 */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HowItWorks } from '../../components/home/HowItWorks';
import { PlanGives } from '../../components/home/PlanGives';
import { timingFacts } from '../../components/home/timing-facts';
import { TimingFacts } from '../../components/home/TimingFacts';
import { HOME_CLOCK } from '../../components/home/typical-clock';
import { renderAt } from '../helpers';

function headingsIn(name: RegExp): (string | null)[] {
  return within(screen.getByRole('region', { name }))
    .getAllByRole('heading', { level: 3 })
    .map((heading) => heading.textContent);
}

describe('home story sections', () => {
  it('walks through the three steps in order, each with its picture', () => {
    renderAt(<HowItWorks />);
    expect(headingsIn(/how it works/i)).toEqual([
      'Tell us about your family',
      'We read the air where you live',
      'Your day moves into cleaner hours',
    ]);
    expect(screen.getByRole('list').tagName).toBe('OL');
    expect(document.querySelectorAll('svg.art')).toHaveLength(3);
  });

  it('previews the plan in its tab order', () => {
    renderAt(<PlanGives />);
    expect(headingsIn(/inside your plan/i)).toEqual([
      'Air clock',
      'Indoor air',
      'Swaps',
      'Community notice',
    ]);
  });

  it('links each timing fact to its entry in the sources register', () => {
    renderAt(<TimingFacts facts={timingFacts(HOME_CLOCK)} />);
    const facts = within(screen.getByRole('region', { name: /why the hour matters/i }));
    expect(facts.getAllByRole('listitem')).toHaveLength(3);
    expect(facts.getByRole('link', { name: /Gani et al\./ })).toHaveAttribute(
      'href',
      '/about#source-gani-2019',
    );
    expect(facts.getByRole('link', { name: 'US EPA, 2011' })).toHaveAttribute(
      'href',
      '/about#source-epa-efh',
    );
  });

  it('shows no source line for a source the register does not hold', () => {
    renderAt(
      <TimingFacts
        facts={[
          {
            id: 'test',
            title: 'A finding',
            text: 'Its words.',
            sourceId: 'no-such-source',
            chart: { kind: 'bars', unit: '×', bars: [{ label: 'One', value: 1 }] },
          },
        ]}
      />,
    );
    expect(screen.getByText('Its words.')).toBeInTheDocument();
    expect(screen.queryByText(/^Source:/)).not.toBeInTheDocument();
  });
});
