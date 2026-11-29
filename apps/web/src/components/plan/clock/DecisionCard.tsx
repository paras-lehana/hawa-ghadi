/**
 * One outing's card: how it is done now and the suggestion (or that nothing cleaner was feasible),
 * the engine's reason, both ledgers, the mask advice, Calendar and station links, and "Why this?".
 * Its number matches the outing's marker on the dial.
 */
import type { ReactElement } from 'react';
import type { Decision, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { TRAVEL_MODE_LABELS } from '../../../lib/labels';
import { outingLinks } from '../../../lib/plan/links';
import { outingInfo } from '../../../lib/plan/plan-view';
import { MASK_NOTE, MASK_WORDS } from '../../../lib/plan/words';
import { ExternalLink } from '../../ui/ExternalLink';
import { usePlanContext } from '../plan-context';
import { OutingLedgers } from './OutingLedgers';
import { WhyThis } from './WhyThis';

export interface DecisionCardProps {
  readonly decision: Decision;
  readonly n: number;
  readonly plan: HouseholdPlan;
}

export function DecisionCard({ decision, n, plan }: DecisionCardProps): ReactElement {
  const { household, today } = usePlanContext();
  const { title, who } = outingInfo(household, decision.routineId);
  const links = outingLinks(decision, household, today, title);
  const { current, suggested } = decision;
  const headingId = `outing-${decision.routineId}-${decision.day}`;
  return (
    <article className="card decision" aria-labelledby={headingId}>
      <h3 id={headingId}>
        <span className="decision__n">
          <span className="visually-hidden">Outing </span>
          {n}
          <span className="visually-hidden">: </span>
        </span>
        {title}
        {who === '' ? null : <span className="muted"> · {who}</span>}
      </h3>
      <p className="decision__move">
        {decision.unchanged ? (
          <>
            Stays at <strong>{current.start}</strong>, {TRAVEL_MODE_LABELS[current.mode]}
          </>
        ) : (
          <>
            Now {current.start}, {TRAVEL_MODE_LABELS[current.mode]} → suggested{' '}
            <strong>
              {suggested.start}, {TRAVEL_MODE_LABELS[suggested.mode]}
            </strong>
          </>
        )}
      </p>
      <p>{decision.reason}</p>
      <OutingLedgers decision={decision} />
      <p className="decision__mask">
        <strong>{MASK_WORDS[decision.mask]}.</strong> <span className="muted">{MASK_NOTE}</span>
      </p>
      <p className="decision__links print-hide">
        <ExternalLink href={links.calendar}>Add {suggested.start} to Google Calendar</ExternalLink>
        {links.station === undefined ? null : (
          <>
            {' · '}
            <ExternalLink href={links.station.href}>{links.station.label}</ExternalLink>
          </>
        )}
      </p>
      <WhyThis plan={plan} decision={decision} />
    </article>
  );
}
