/** The 404 page: the address matches no page, with the two useful ways back. */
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
