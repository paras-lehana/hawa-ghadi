/**
 * The plan page's body: the title, then the forecast loading, an error with a retry, or the
 * five-tab plan. Focus lands on the title when the plan appears, so a screen reader announces it,
 * and the tabs below read the household, day and version from the `PlanContext` provided here.
 */
import { type ReactElement, useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { Household } from '@hawa-ghadi/core/schemas';
import { PLAN_HEADING_ID, focusPlanHeading } from '../../lib/plan/focus';
import { householdSummary } from '../../lib/plan/plan-view';
import { useCategoryColours } from '../../lib/plan/use-category-colours';
import { usePlan } from '../../lib/plan/use-plan';
import { PageHero } from '../ui/PageHero';
import { PlanContext, type PlanContextValue } from './plan-context';
import { PlanTabs } from './PlanTabs';

export interface PlanViewProps {
  readonly household: Household;
  readonly version: number;
  readonly save: PlanContextValue['save'];
  /** A damaged share link that was ignored in favour of this session's household. */
  readonly linkError: string | undefined;
}

export function PlanView({ household, version, save, linkError }: PlanViewProps): ReactElement {
  const state = usePlan(household);
  const root = useRef<HTMLDivElement>(null);
  useCategoryColours(root);
  const ready = state.status === 'ready';

  // A layout effect moves focus in the same commit that shows the plan, never a beat behind.
  useLayoutEffect(() => {
    if (ready) focusPlanHeading();
  }, [ready]);

  return (
    <div className="container plan" ref={root}>
      <PageHero eyebrow="Air plan" title="Your air plan" headingId={PLAN_HEADING_ID}>
        {householdSummary(household)}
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
        <PlanContext value={{ household, today: state.today, version, save }}>
          <PlanTabs plan={state.plan} air={state.air} />
        </PlanContext>
      ) : null}
    </div>
  );
}
