/**
 * The home page's opening: the page's one h1, the pitch, the day's sky and the two ways to start
 * (describe the family in your own words, or fill in the form).
 */
import type { ReactElement } from 'react';
import { ELEMENT_IDS } from '../ui/element-ids';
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
          <a className="button button--cta" href={`#${ELEMENT_IDS.describe}`}>
            Describe your family
          </a>
          <a className="button" href={`#${ELEMENT_IDS.householdForm}`}>
            Fill in the form
          </a>
        </div>
      </div>
      <SkyBand />
    </div>
  );
}
