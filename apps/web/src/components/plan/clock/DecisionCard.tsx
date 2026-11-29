/**
 * One outing's card: what changes, why, both ledgers, the mask advice and "Why this?".
 *
 * Responsibility: show how an outing is done now and how the plan suggests doing it (or that
 * nothing cleaner was feasible), with the engine's one-line reason, the Breathe-less and Emit-less
 * ledgers, the mask advice for the suggested time and links to put that time in Google Calendar
 * (and, for the metro or a bus, find the nearest station on Google Maps). Boundary: draws one
 * `Decision`; the number on the card matches the marker on the dial.
 */
import type { ReactElement } from 'react';
import type { Decision, Household, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { TRAVEL_MODE_LABELS } from '../../../lib/labels';
import { outingLinks } from '../../../lib/plan/links';
import { outingInfo } from '../../../lib/plan/plan-view';
import { MASK_NOTE, MASK_WORDS } from '../../../lib/plan/words';
import { OutingLedgers } from './OutingLedgers';
import { WhyThis } from './WhyThis';

export interface DecisionCardProps {
  readonly decision: Decision;
  readonly n: number;
  readonly plan: HouseholdPlan;
  readonly household: Household;
  /** The browser's date, so the Calendar event lands on the right day. */
  readonly today: string;
}

export function DecisionCard({
  decision,
  n,
  plan,
  household,
  today,
}: DecisionCardProps): ReactElement {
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
      <OutingLedgers decision={decision} household={household} />
      <p className="decision__mask">
        <strong>{MASK_WORDS[decision.mask]}.</strong> <span className="muted">{MASK_NOTE}</span>
      </p>
      <p className="decision__links print-hide">
        <a href={links.calendar} target="_blank" rel="noreferrer noopener">
          Add {decision.suggested.start} to Google Calendar
        </a>
        {links.station === undefined ? null : (
          <>
            {' · '}
            <a href={links.station.href} target="_blank" rel="noreferrer noopener">
              {links.station.label}
            </a>
          </>
        )}
      </p>
      <WhyThis plan={plan} decision={decision} />
    </article>
  );
}
