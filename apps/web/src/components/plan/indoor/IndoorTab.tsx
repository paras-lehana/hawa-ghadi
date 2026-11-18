/**
 * The Indoor tab: when to air the rooms, the bedroom purifier, the smoke sources to cut and a
 * low-cost filter to build.
 *
 * Responsibility: lay out the indoor plan the engine made (airing windows, purifier size and
 * hours, bedroom PM2.5 without and with the plan, each habit's smoke and advice). A carbon-monoxide
 * warning comes first whenever the family burns coal or kerosene indoors, using core's own safety
 * flag and advice for the habit. Boundary: draws `IndoorPlan`; every number is the engine's.
 */
import type { ReactElement } from 'react';
import { HABIT_PROFILE } from '@hawa-ghadi/core/domain';
import type { HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { INDOOR_HABIT_LABELS } from '../../../lib/labels';
import { AiringCard } from './AiringCard';
import { DiyFilterCard } from './DiyFilterCard';
import { PurifierCard } from './PurifierCard';
import { SourceCuts } from './SourceCuts';

export interface IndoorTabProps {
  readonly plan: HouseholdPlan;
}

export function IndoorTab({ plan }: IndoorTabProps): ReactElement {
  const { indoor } = plan;
  const dangers = indoor.sourceCuts.filter((cut) => HABIT_PROFILE[cut.habit].co);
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
