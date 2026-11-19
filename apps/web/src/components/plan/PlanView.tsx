/**
 * The plan page's body: title, then loading, an error with a retry, or the five-tab plan.
 *
 * Responsibility: run the plan hook for the household and show each state the way a reader needs
 * it (a status while the forecast loads, an alert with a retry if it cannot be used, focus on the
 * title when the plan appears). Boundary: no plan content; `PlanTabs` draws it.
 */
import { type ReactElement, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Household } from '@hawa-ghadi/core/schemas';
import type { saveHousehold } from '../../lib/household-state';
import { PLAN_HEADING_ID, focusPlanHeading } from '../../lib/plan/focus';
import { useCategoryColours } from '../../lib/plan/use-category-colours';
import { usePlan } from '../../lib/plan/use-plan';
import { PageHero } from '../ui/PageHero';
import { PlanTabs } from './PlanTabs';

export interface PlanViewProps {
  readonly household: Household;
  readonly version: number;
  readonly save: typeof saveHousehold;
  /** A damaged share link that was ignored in favour of this session's household. */
  readonly linkError: string | undefined;
}

export function PlanView({ household, version, save, linkError }: PlanViewProps): ReactElement {
  const state = usePlan(household);
  const root = useRef<HTMLDivElement>(null);
  useCategoryColours(root);
  const ready = state.status === 'ready';

  // Landing on the title when the plan first appears lets a screen reader announce the result; a
  // layout effect does it in the same commit that shows the plan, so focus is never a beat behind.
  useLayoutEffect(() => {
    if (ready) focusPlanHeading();
  }, [ready]);

  return (
    <div className="container plan" ref={root}>
      <PageHero eyebrow="Air plan" title="Your air plan" headingId={PLAN_HEADING_ID}>
        {`For ${household.place.name}: ${household.people.length} ${household.people.length === 1 ? 'person' : 'people'}, ${household.routines.length} ${household.routines.length === 1 ? 'outing' : 'outings'}.`}
      </PageHero>
      {linkError === undefined ? null : (
        <p className="notice notice--error" role="alert">
          {linkError}
        </p>
      )}
      <p className="plan__edit print-hide">
        <Link to="/" className="button button--quiet">
          Edit your family’s details
        </Link>
      </p>
      {state.status === 'loading' ? (
        <p className="notice" role="status">
          <span className="spinner" aria-hidden="true" /> Fetching today’s and tomorrow’s forecast…
        </p>
      ) : null}
      {state.status === 'error' ? (
        <div className="notice notice--error" role="alert">
          <p>{state.message}</p>
          <button type="button" className="button" onClick={state.retry}>
            Try again
          </button>
        </div>
      ) : null}
      {state.status === 'ready' ? (
        <PlanTabs
          plan={state.plan}
          air={state.air}
          today={state.today}
          household={household}
          version={version}
          save={save}
        />
      ) : null}
    </div>
  );
}
