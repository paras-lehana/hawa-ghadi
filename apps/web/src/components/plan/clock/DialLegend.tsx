/**
 * The air clock's key, in words: the six categories, what a bar's height means and what the
 * markers mean.
 *
 * Responsibility: make the dial readable without colour (every swatch has its category written
 * beside it, and height and outline carry the rest). Boundary: static text; the colours come from
 * the same category classes as the dial's bars.
 */
import type { ReactElement } from 'react';
import { AQI_CATEGORIES } from '@hawa-ghadi/core/schemas';
import { CATEGORY_WORDS } from '../../../lib/plan/words';

export interface DialLegendProps {
  /** A reading adjusted the model, so the dashed raw-model outline can appear. */
  readonly calibrated: boolean;
}

export function DialLegend({ calibrated }: DialLegendProps): ReactElement {
  return (
    <div className="legend">
      <h3>How to read the clock</h3>
      <ul className="plain-list legend__categories" role="list">
        {AQI_CATEGORIES.map((category) => (
          <li key={category}>
            <span className={`aqi-swatch aqi-swatch--${category}`} aria-hidden="true" />
            {CATEGORY_WORDS[category]}
          </li>
        ))}
      </ul>
      <ul className="legend__notes">
        <li>Each bar is one hour; a taller bar means more PM2.5 in that hour.</li>
        <li>The inner line marks the cleanest window (solid) and the worst (dashed).</li>
        <li>
          Outer ring: a hollow circle is when an outing happens now, a filled one is the suggested
          time; the number matches its card.
        </li>
        {calibrated ? (
          <li>A dashed outline shows the raw forecast where your reading changed the hour.</li>
        ) : null}
      </ul>
    </div>
  );
}
