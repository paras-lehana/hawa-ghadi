/**
 * The hero's picture: one winter day's sky over a city — night, dawn haze, the clear afternoon
 * gap with the sun in it, dusk smog — above a skyline.
 *
 * Responsibility: the product's idea drawn once, with no numbers in it (the plan page shows the
 * real hours). Boundary: decorative (aria-hidden); the captions under it say the same in words.
 * The sky itself is the shared --sky-line gradient (home.css); colours come from tokens, so it
 * follows the theme, and the haze drifts unless motion is reduced or paused.
 */
import type { ReactElement } from 'react';

/** A row of blocks and two spires along the bottom edge, 0 to 400 wide. */
const SKYLINE =
  'M0 200V174h14V156h10V170h8V142h16V162h10V152h12V170h8V136h14V120h6V136h6V160h12V172h16V148h10V166h18V162h8V174h14V132h12V116h4V132h8V156h10V174h14V150h12V170h16V164h6V154h18V170h10V140h14V168h12V176h10V146h16V164h12V156h14V172h30V200z';

export function SkyBand(): ReactElement {
  return (
    <figure className="sky-band">
      <svg viewBox="0 0 400 200" aria-hidden="true" focusable="false">
        <circle className="sky-band__sun" cx="232" cy="70" r="16" />
        <path
          className="sky-band__haze"
          d="M-40 104c30-10 60-10 90 0s60 10 90 0 60-10 90 0M-40 122c30-10 60-10 90 0s60 10 90 0 60-10 90 0"
        />
        <path
          className="sky-band__haze sky-band__haze--dusk"
          d="M270 108c30-10 60-10 90 0s60 10 90 0M270 126c30-10 60-10 90 0s60 10 90 0"
        />
        <path className="sky-band__city" d={SKYLINE} />
      </svg>
      <figcaption>
        <span>Dawn haze</span>
        <span>Afternoon gap</span>
        <span>Dusk smog</span>
      </figcaption>
    </figure>
  );
}
