/**
 * The Indoor tab: when to air the rooms, the bedroom purifier, the smoke sources to cut and a
 * low-cost filter to build. A carbon-monoxide warning with core's own advice comes first whenever
 * the family burns coal or kerosene indoors.
 */
import type { ReactElement } from 'react';
import type { HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { INDOOR_HABIT_LABELS } from '../../../lib/labels';
import { isCarbonMonoxideRisk } from '../../../lib/plan/indoor-view';
import { AiringCard } from './AiringCard';
import { DiyFilterCard } from './DiyFilterCard';
import { PurifierCard } from './PurifierCard';
import { SourceCuts } from './SourceCuts';

export interface IndoorTabProps {
  readonly plan: HouseholdPlan;
}

export function IndoorTab({ plan }: IndoorTabProps): ReactElement {
  const { indoor } = plan;
  const dangers = indoor.sourceCuts.filter((cut) => isCarbonMonoxideRisk(cut.habit));
  return (
    <div className="indoor">
      <h2>Indoor air</h2>
      {dangers.map((cut) => (
        <div key={cut.habit} className="notice notice--error" role="note">
          <h3>Carbon monoxide warning: {INDOOR_HABIT_LABELS[cut.habit]}</h3>
          <p>{cut.advice}</p>
        </div>
      ))}
      <AiringCard indoor={indoor} />
      <PurifierCard indoor={indoor} />
      <SourceCuts cuts={indoor.sourceCuts} />
      <DiyFilterCard />
    </div>
  );
}
