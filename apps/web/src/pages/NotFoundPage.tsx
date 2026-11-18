/**
 * 404: a page that does not exist, with the way back.
 *
 * Responsibility: say plainly the address is unknown and offer the two useful next steps.
 * Boundary: static copy; the router shows it for any path it does not know.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { PageHero } from '../components/ui/PageHero';
import { usePageTitle } from '../lib/use-page-title';

export function NotFoundPage(): ReactElement {
  usePageTitle('Page not found');
  return (
    <div className="container">
      <PageHero eyebrow="404" title="This page is lost in the haze">
        The address does not match any page. Your plan, if you made one, is still in this tab.
      </PageHero>
      <div className="actions">
        <Link to="/" className="button button--cta">
          Go to your family’s details
        </Link>
        <Link to="/about" className="button">
          How it works
        </Link>
      </div>
    </div>
  );
}
