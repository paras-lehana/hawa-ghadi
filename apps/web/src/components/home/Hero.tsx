/**
 * The home page's opening: the one h1, the pitch, the day's sky and two ways in.
 *
 * Responsibility: say in five seconds on a phone what Hawa Ghadi does and for whom, then point at
 * the two ways to start (describe the family in your own words, or fill the form). Boundary:
 * static copy; the boundary line (not medical advice) is repeated in the footer on every page.
 */
import type { ReactElement } from 'react';
import { SkyBand } from './SkyBand';

export function Hero(): ReactElement {
  return (
    <div className="hero">
      <div className="hero__copy">
        <p className="eyebrow">
          <span lang="hi">हवा घड़ी</span> · the air clock
        </p>
        <h1 tabIndex={-1}>Cleaner hours for your family’s day</h1>
        <p className="lede">
          Hawa Ghadi shows your family which hours of today and tomorrow have the cleanest air,
          moves your routines into them, and shows how much smoke each choice keeps out of your
          lungs and off your street.
        </p>
        <div className="actions">
          <a className="button button--cta" href="#describe">
            Describe your family
          </a>
          <a className="button" href="#household-form">
            Fill in the form
          </a>
        </div>
      </div>
      <SkyBand />
    </div>
  );
}
