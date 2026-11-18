/**
 * The outings layer of the air clock: arcs for how long each outing lasts and numbered markers for
 * when it starts.
 *
 * Responsibility: for every outing draw a thin dashed arc and a hollow marker at the time it is
 * done now, a bold arc and a filled marker at the suggested time, and a dotted line between the two
 * when it moves; the number matches the outing's card below. Boundary: SVG attributes only, inside
 * the dial's <svg>; labels come with the model.
 */
import type { ReactElement } from 'react';
import type { DialOuting } from '../../../lib/plan/dial-model';

export interface DialOutingsProps {
  readonly outings: readonly DialOuting[];
}

/** Marker radius in the dial's own units: roomy enough for a two-digit number. */
const MARKER_RADIUS = 9;

export function DialOutings({ outings }: DialOutingsProps): ReactElement {
  return (
    <g>
      {outings.map((outing) => (
        <g key={outing.routineId}>
          <title>{outing.label}</title>
          {outing.unchanged ? null : (
            <>
              <path className="dial__now-arc" d={outing.currentArc} />
              {outing.linkArc === undefined ? null : (
                <path className="dial__link" d={outing.linkArc} />
              )}
              <circle
                className="dial__marker dial__marker--now"
                cx={outing.currentMarker.x}
                cy={outing.currentMarker.y}
                r={MARKER_RADIUS}
              />
            </>
          )}
          <path className="dial__outing-arc" d={outing.suggestedArc} />
          <circle
            className="dial__marker dial__marker--next"
            cx={outing.suggestedMarker.x}
            cy={outing.suggestedMarker.y}
            r={MARKER_RADIUS}
          />
          <text
            className="dial__marker-n"
            x={outing.suggestedMarker.x}
            y={outing.suggestedMarker.y}
          >
            {outing.n}
          </text>
        </g>
      ))}
    </g>
  );
}
