/**
 * The five plan tabs and what they share: the notices above them and the live announcement.
 *
 * Responsibility: wire Air clock, Indoor, Swaps, Community and Ask into the accessible `Tabs`, show
 * the labelled-fallback notice when the forecast is a typical day, and apply an Ask proposal (change
 * the household, re-plan, return to the Air clock and announce it). Boundary: each tab draws its
 * own content from the plan it is given; nothing here computes a number.
 */
import { type ReactElement, useState } from 'react';
import type { AirSeries, Household, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import type { saveHousehold } from '../../lib/household-state';
import { focusPlanHeading } from '../../lib/plan/focus';
import { applyProposal, type Proposal } from '../../lib/plan/proposal';
import { LiveRegion } from '../ui/LiveRegion';
import { Tabs } from '../ui/Tabs';
import { AirClockTab } from './clock/AirClockTab';
import { AskTab } from './ask/AskTab';
import { CommunityTab } from './community/CommunityTab';
import { IndoorTab } from './indoor/IndoorTab';
import { SwapsTab } from './swaps/SwapsTab';

export interface PlanTabsProps {
  readonly plan: HouseholdPlan;
  readonly air: AirSeries;
  readonly today: string;
  readonly household: Household;
  readonly version: number;
  readonly save: typeof saveHousehold;
}

const CLOCK_TAB = 'clock';

export function PlanTabs({
  plan,
  air,
  today,
  household,
  version,
  save,
}: PlanTabsProps): ReactElement {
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
          {
            id: CLOCK_TAB,
            label: 'Air clock',
            panel: (
              <AirClockTab
                plan={plan}
                air={air}
                household={household}
                today={today}
                version={version}
              />
            ),
          },
          { id: 'indoor', label: 'Indoor', panel: <IndoorTab plan={plan} /> },
          {
            id: 'swaps',
            label: 'Swaps',
            panel: <SwapsTab plan={plan} budget={household.home.budget} />,
          },
          {
            id: 'community',
            label: 'Community',
            panel: <CommunityTab plan={plan} today={today} />,
          },
          {
            id: 'ask',
            label: 'Ask',
            panel: <AskTab household={household} today={today} onApply={applyChange} />,
          },
        ]}
      />
      <p className="muted plan__disclaimer">{plan.disclaimer}</p>
    </>
  );
}
