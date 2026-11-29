/**
 * The logo mark, drawn from the name (Hawa Ghadi, the air clock): a 24-hour face of clear sky with
 * noon at the top, its hand on the clean afternoon window (the green arc, 14:00 to 16:00) above a
 * band of night haze. public/favicon.svg draws the same shapes. Decorative; the words beside it
 * carry the name.
 */
import type { ReactElement } from 'react';

export function BrandMark(): ReactElement {
  return (
    <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle
        className="brand__face"
        cx="16"
        cy="16"
        r="14.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        className="brand__haze"
        strokeWidth="2"
        d="M5.5 22.5c2.2-1.6 4.3-1.6 6.5 0s4.3 1.6 6.5 0 4.3-1.6 6.5 0"
      />
      <path className="brand__window" strokeWidth="3" d="M21.5 6.47A11 11 0 0 1 25.53 10.5" />
      <path d="M16 16 21.66 10.34" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="16" cy="16" r="1.8" fill="currentColor" />
    </svg>
  );
}
