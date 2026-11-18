/**
 * The plan page: the family's air plan in five tabs (Air clock, Indoor, Swaps, Community, Ask).
 *
 * Responsibility: read the household the address or this session carries and show its plan, or send
 * the reader back to the form with a clear reason (nothing entered yet, a damaged share link).
 * Boundary: no plan building here; `PlanView` fetches the forecast and builds the plan with core.
 * The plan's styles ship with this lazy chunk, so the home page does not pay for them.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { PlanView } from '../components/plan/PlanView';
import { PageHero } from '../components/ui/PageHero';
import { useHousehold } from '../lib/household-state';
import { usePageTitle } from '../lib/use-page-title';
import '../styles/plan/aqi.css';
import '../styles/plan/plan.css';
import '../styles/plan/clock.css';
import '../styles/plan/cards.css';
import '../styles/plan/panels.css';

export function PlanPage(): ReactElement {
  usePageTitle('Your air plan');
  const { household, linkError, version, save } = useHousehold();
  if (household !== undefined) {
    return <PlanView household={household} version={version} save={save} linkError={linkError} />;
  }
  return (
    <div className="container">
      <PageHero eyebrow="Air plan" title="Your air plan">
        Tell us about your family first, then make your plan.
      </PageHero>
      {linkError === undefined ? null : (
        <p className="notice notice--error" role="alert">
          {linkError}
        </p>
      )}
      <Link to="/" className="button button--cta">
        Describe your family
      </Link>
    </div>
  );
}
