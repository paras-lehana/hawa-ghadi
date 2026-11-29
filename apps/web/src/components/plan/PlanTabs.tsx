/**
 * The five plan tabs and what they share: the live announcement, the notice for a typical-day
 * fallback, and applying an Ask proposal (save the changed household, return to the Air clock and
 * announce it). Each tab draws its own content from the plan; nothing here computes a number.
 */
import { type ReactElement, useState } from 'react';
import type { AirSeries, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { focusPlanHeading } from '../../lib/plan/focus';
import { applyProposal, type Proposal } from '../../lib/plan/proposal';
import { LiveRegion } from '../ui/LiveRegion';
import { Tabs } from '../ui/Tabs';
import { AirClockTab } from './clock/AirClockTab';
import { AskTab } from './ask/AskTab';
import { CommunityTab } from './community/CommunityTab';
import { IndoorTab } from './indoor/IndoorTab';
import { usePlanContext } from './plan-context';
import { SwapsTab } from './swaps/SwapsTab';

export interface PlanTabsProps {
  readonly plan: HouseholdPlan;
  readonly air: AirSeries;
}

const CLOCK_TAB = 'clock';

export function PlanTabs({ plan, air }: PlanTabsProps): ReactElement {
  const { household, save } = usePlanContext();
  const [selected, setSelected] = useState(CLOCK_TAB);
  const [announcement, setAnnouncement] = useState(
    `Plan ready for ${plan.placeName}. ${plan.days[0]?.headline ?? ''}`,
  );

  /** Applies a proposal the family approved; returns a message only when it cannot be applied. */
  function applyChange(proposal: Proposal): string | undefined {
    const next = applyProposal(household, proposal);
    if (!next.ok) return next.error.message;
    save(next.value);
    setSelected(CLOCK_TAB);
    setAnnouncement(`Applied: ${proposal.summary}. Your plan was recalculated.`);
    focusPlanHeading();
    return undefined;
  }

  return (
    <>
      <LiveRegion message={announcement} />
      {plan.airSource === 'typical-winter-day' ? (
        <p className="notice" role="note">
          The live forecast could not be fetched, so this plan uses a typical winter day for your
          region. Treat it as a guide, and try again later for today’s forecast.
        </p>
      ) : null}
      <Tabs
        idPrefix="plan"
        label="Plan sections"
        selectedId={selected}
        onSelect={setSelected}
        items={[
          { id: CLOCK_TAB, label: 'Air clock', panel: <AirClockTab plan={plan} air={air} /> },
          { id: 'indoor', label: 'Indoor', panel: <IndoorTab plan={plan} /> },
          {
            id: 'swaps',
            label: 'Swaps',
            panel: <SwapsTab plan={plan} budget={household.home.budget} />,
          },
          { id: 'community', label: 'Community', panel: <CommunityTab plan={plan} /> },
          { id: 'ask', label: 'Ask', panel: <AskTab onApply={applyChange} /> },
        ]}
      />
      <p className="muted plan__disclaimer">{plan.disclaimer}</p>
    </>
  );
}
