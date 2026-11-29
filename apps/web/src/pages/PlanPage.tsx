/**
 * The plan page: the household's plan in five tabs, or the way back to the form with the reason
 * (nothing entered yet, or a damaged share link). The plan's styles load with this lazy page, so
 * the home page does not pay for them.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { PlanView } from '../components/plan/PlanView';
import { ErrorNotice } from '../components/ui/ErrorNotice';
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
      {linkError === undefined ? null : <ErrorNotice>{linkError}</ErrorNotice>}
      <Link to="/" className="button button--cta">
        Describe your family
      </Link>
    </div>
  );
}
