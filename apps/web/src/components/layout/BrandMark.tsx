/**
 * The logo mark: a clock face of clear sky, its hands at three o'clock, over a band of haze
 * (public/favicon.svg draws the same shapes). Decorative; the text beside it carries the name.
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
        d="M5.5 21.5c2.2-1.6 4.3-1.6 6.5 0s4.3 1.6 6.5 0 4.3-1.6 6.5 0"
      />
      <path d="M16 7.5V16h6.5" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="16" cy="16" r="1.6" fill="currentColor" />
    </svg>
  );
}
