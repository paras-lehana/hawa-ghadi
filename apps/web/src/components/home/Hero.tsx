/**
 * The home page's opening: the air clock of a typical winter day with the name round it in large
 * type, the page's one h1, the two ways to start (describe the family, or fill in the form) and a
 * caption that says plainly what the clock shows.
 */
import type { ReactElement } from 'react';
import { spanWords } from '../../lib/plan/time';
import { ELEMENT_IDS } from '../ui/element-ids';
import { AirClockArt } from './AirClockArt';
import { SmogSky } from './SmogSky';
import { HOME_CLOCK } from './typical-clock';

export function Hero(): ReactElement {
  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero__art">
        <SmogSky />
        {/* The large name is a picture of the words; the line above the h1 says them once. */}
        <p className="hero__word hero__word--behind" aria-hidden="true">
          Hawa
        </p>
        {HOME_CLOCK === undefined ? null : <AirClockArt clock={HOME_CLOCK} />}
        <p className="hero__word hero__word--front" aria-hidden="true">
          Ghadi
        </p>
      </div>
      <div className="hero__copy">
        <p className="hero__name">
          Hawa Ghadi, <span lang="hi">हवा घड़ी</span>: the air clock
        </p>
        <h1 id="hero-title" tabIndex={-1}>
          Cleaner hours for your family’s day
        </h1>
        <p className="hero__lede">
          Find the cleanest hours of today and tomorrow, move your family’s outings into them, and
          see what each move keeps out of your lungs.
        </p>
        <div className="actions hero__actions">
          <a className="button button--cta" href={`#${ELEMENT_IDS.describe}`}>
            Describe your family
          </a>
          <a className="button" href={`#${ELEMENT_IDS.householdForm}`}>
            Fill in the form
          </a>
        </div>
      </div>
      {HOME_CLOCK === undefined ? null : (
        <p className="hero__caption">
          A typical {HOME_CLOCK.city} winter day, not a forecast: each hour in its CPCB colour,
          taller when the air is dirtier. The hand rests on the cleanest two hours,{' '}
          {spanWords(HOME_CLOCK.window)}.
        </p>
      )}
    </section>
  );
}
