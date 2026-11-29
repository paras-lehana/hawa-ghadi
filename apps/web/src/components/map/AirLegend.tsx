/**
 * The air map's key, in words and colour: the six CPCB categories with their index spans, or,
 * while Google's heatmap shows, what its own scale means.
 *
 * Responsibility: make the map readable without colour (each swatch has its category and span
 * written beside it) and never let Google's colours pass for the CPCB scale. Boundary: the swatch
 * colours are the plan's category variables, set from core's one colour table.
 */
import type { ReactElement } from 'react';
import { AQI_CATEGORIES } from '@hawa-ghadi/core/schemas';
import { categorySpan } from '../../lib/map/grid-view';
import { CATEGORY_WORDS } from '../../lib/plan/words';

export interface AirLegendProps {
  /** Google's heatmap is showing instead of the squares. */
  readonly heatmap: boolean;
}

export function AirLegend({ heatmap }: AirLegendProps): ReactElement {
  if (heatmap) {
    return (
      <p className="air-around__note">
        The colours now are Google’s Universal AQI, where a higher number means cleaner air. It is a
        different scale from the CPCB estimate used everywhere else in your plan; the readings below
        stay on the CPCB scale.
      </p>
    );
  }
  return (
    <ul
      className="plain-list air-around__key"
      role="list"
      aria-label="Key: AQI estimate, CPCB scale"
    >
      {AQI_CATEGORIES.map((category) => (
        <li key={category}>
          <span className={`aqi-swatch aqi-swatch--${category}`} aria-hidden="true" />
          {CATEGORY_WORDS[category]} <span className="muted">{categorySpan(category)}</span>
        </li>
      ))}
    </ul>
  );
}
