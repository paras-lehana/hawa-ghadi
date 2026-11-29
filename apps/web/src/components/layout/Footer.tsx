/**
 * The site footer: what the product is (with the way to the demo video), the medical boundary,
 * the attribution the air data's licence asks for (Open-Meteo, Copernicus CAMS, CC BY 4.0) and the
 * privacy promise.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { DISCLAIMER } from '@hawa-ghadi/core/domain';
import { ELEMENT_IDS } from '../ui/element-ids';
import { BrandMark } from './BrandMark';

export function Footer(): ReactElement {
  return (
    <footer className="site-footer">
      <div className="site-footer__inner container">
        <div>
          <p className="site-footer__brand">
            <BrandMark />
            <span>
              Hawa Ghadi <span lang="hi">हवा घड़ी</span>
            </span>
          </p>
          <p>
            Moves your family’s outings into the cleaner hours and shows what each choice keeps out
            of your lungs and off your street. Code computes every number; Gemini reads and
            explains.
          </p>
          <Link to="/demo">Watch the two-minute demo</Link>
        </div>
        <div>
          <p className="site-footer__title">Not medical advice</p>
          <p>{DISCLAIMER}</p>
          <p>
            Symptoms? See a doctor. Emergency: call <a href="tel:112">112</a>.
          </p>
        </div>
        <div>
          <p className="site-footer__title">Air data and privacy</p>
          <p>
            Forecasts from the{' '}
            <a href="https://open-meteo.com/en/docs/air-quality-api">Open-Meteo Air Quality API</a>{' '}
            (Copernicus Atmosphere Monitoring Service), licensed{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.
          </p>
          <p>No accounts and no database: your plan is worked out in this browser.</p>
          <Link to={`/about#${ELEMENT_IDS.sources}`}>Method and sources</Link>
        </div>
      </div>
    </footer>
  );
}
