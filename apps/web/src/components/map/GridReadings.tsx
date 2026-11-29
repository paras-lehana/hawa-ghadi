/**
 * Every square's reading in words, nearest first: the air map's text alternative, with the
 * cleanest and the worst square named up front.
 *
 * Responsibility: say where each square is from home (distance and compass point) and what it
 * reads, so nothing on the map depends on seeing it. Boundary: words over the server's grid; the
 * geometry and wording are lib/map/grid-view.ts.
 */
import { type ReactElement, useMemo } from 'react';
import type { AirGrid, Place } from '@hawa-ghadi/core/schemas';
import { gridExtremes, readingWords, readingsByDistance } from '../../lib/map/grid-view';

export interface GridReadingsProps {
  readonly grid: AirGrid;
  readonly home: Place;
}

export function GridReadings({ grid, home }: GridReadingsProps): ReactElement {
  const { lat, lon } = home;
  const readings = useMemo(() => readingsByDistance(grid, { lat, lon }), [grid, lat, lon]);
  const extremes = gridExtremes(readings);
  return (
    <>
      {extremes === undefined ? null : (
        <p className="air-around__extremes">
          Cleanest nearby: <strong>{extremes.cleanest.where}</strong>,{' '}
          {readingWords(extremes.cleanest.cell)}. Worst: <strong>{extremes.worst.where}</strong>,{' '}
          {readingWords(extremes.worst.cell)}.
        </p>
      )}
      <details className="air-around__readings">
        <summary>Every square in words ({readings.length})</summary>
        <ul className="plain-list" role="list">
          {readings.map(({ cell, where }) => (
            <li key={`${cell.lat},${cell.lon}`}>
              <strong>{where}</strong>: {readingWords(cell)}
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
