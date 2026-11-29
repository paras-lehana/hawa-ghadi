/**
 * The site footer: the city at night rising from it, what the product is (with the way to the demo
 * video), the medical boundary, the attribution the air data's licence asks for (Open-Meteo,
 * Copernicus CAMS, CC BY 4.0) and the privacy promise.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { DISCLAIMER } from '@hawa-ghadi/core/domain';
import { ELEMENT_IDS } from '../ui/element-ids';
import { BrandMark } from './BrandMark';

/** The roofs of blocks and two spires along the footer's top edge, 400 wide, stretched to fit. */
const CITY_ROOFLINE =
  'M0 174h14V156h10V170h8V142h16V162h10V152h12V170h8V136h14V120h6V136h6V160h12V172h16V148h10V166h18V162h8V174h14V132h12V116h4V132h8V156h10V174h14V150h12V170h16V164h6V154h18V170h10V140h14V168h12V176h10V146h16V164h12V156h14V172h30';
/** The same roofs closed down to the footer, filled in the night colour. */
const CITY_BLOCKS = `${CITY_ROOFLINE}V200H0z`;

export function Footer(): ReactElement {
  return (
    <footer className="site-footer">
      <svg
        className="site-footer__city"
        viewBox="0 114 400 87"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <path className="site-footer__blocks" d={CITY_BLOCKS} />
        <path className="site-footer__roofs" d={CITY_ROOFLINE} />
      </svg>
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
