/**
 * The 404 page: a clock whose hours have gone into the haze, the address matching no page, and the
 * two useful ways back.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { SmogSky } from '../components/home/SmogSky';
import { ArtFrame } from '../components/ui/ArtFrame';
import { PageHero } from '../components/ui/PageHero';
import { usePageTitle } from '../lib/use-page-title';
import '../styles/art.css';

/** The lost clock keeps only its twelve ticks, a turn of 30 degrees apart. */
const LOST_TICKS = Array.from({ length: 12 }, (_unused, index) => index * 30);

export function NotFoundPage(): ReactElement {
  usePageTitle('Page not found');
  return (
    <div className="container lost">
      <div className="lost__art">
        <ArtFrame className="art lost__clock" viewBox="0 0 120 120">
          <circle className="art__paper" cx="60" cy="60" r="52" />
          {LOST_TICKS.map((degrees) => (
            <path
              key={degrees}
              className="art__line"
              d="M60 13v7"
              transform={`rotate(${degrees} 60 60)`}
            />
          ))}
          <path className="art__line" d="M60 60V30M60 60l15 9" />
          <circle className="art__ink" cx="60" cy="60" r="4" />
        </ArtFrame>
        <SmogSky />
      </div>
      <div className="lost__words">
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
    </div>
  );
}
