/**
 * The air clock: a 24-hour dial of the day's PM2.5, with the family's outings on a track.
 *
 * Responsibility: draw one bar per hour (taller means more PM2.5, coloured by category, outlined in
 * ink so the colour is never the only cue), the cleanest and worst windows on an inner rail (solid
 * and dashed), and each outing as a numbered marker, hollow for how it is done now and filled for
 * the suggested time, joined by a dotted arc. Noon is at the top. Boundary: pure drawing of the
 * `DialModel`; all geometry is SVG attributes (no inline style, CSP), and the same hours are in
 * the table below the dial for anyone who cannot use the picture.
 */
import type { ReactElement } from 'react';
import { clockOf } from '@hawa-ghadi/core';
import type { DaySummary } from '@hawa-ghadi/core/schemas';
import {
  DIAL_CENTRE,
  DIAL_LABEL_RADIUS,
  DIAL_SIZE,
  pointAt,
} from '../../../lib/plan/dial-geometry';
import type { DialModel } from '../../../lib/plan/dial-model';
import { CATEGORY_WORDS } from '../../../lib/plan/words';
import { DialOutings } from './DialOutings';

export interface DayDialProps {
  readonly model: DialModel;
  readonly summary: DaySummary;
}

/** Hour labels: the four quarter-days, noon at the top. */
const LABEL_MINUTES = [0, 360, 720, 1080] as const;

export function DayDial({ model, summary }: DayDialProps): ReactElement {
  const description = `Air clock: ${summary.aqi}, ${CATEGORY_WORDS[summary.category]}. Taller bars mean more PM2.5. ${model.outings.map((o) => o.label).join('. ')}`;
  return (
    <figure className="dial">
      <svg
        className="dial__svg"
        viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}
        role="img"
        aria-label={description}
      >
        <circle className="dial__face" cx={DIAL_CENTRE} cy={DIAL_CENTRE} r={DIAL_SIZE / 2 - 2} />
        {model.bars.map((bar) => (
          <g key={bar.hour}>
            <path className={`dial__bar dial__bar--${bar.category}`} d={bar.path}>
              <title>{bar.label}</title>
            </path>
            {bar.modelPath === undefined ? null : (
              <path className="dial__model" d={bar.modelPath} />
            )}
          </g>
        ))}
        {model.rails.map((rail) => (
          <path key={rail.label} className={`dial__rail dial__rail--${rail.kind}`} d={rail.path}>
            <title>{rail.label}</title>
          </path>
        ))}
        {LABEL_MINUTES.map((minute) => {
          const at = pointAt(minute, DIAL_LABEL_RADIUS);
          return (
            <text key={minute} className="dial__hour" x={at.x} y={at.y}>
              {clockOf(minute)}
            </text>
          );
        })}
        <text className="dial__centre" x={DIAL_CENTRE} y={DIAL_CENTRE - 2}>
          {summary.aqi}
        </text>
        <text className="dial__centre-note" x={DIAL_CENTRE} y={DIAL_CENTRE + 18}>
          {CATEGORY_WORDS[summary.category]}
        </text>
        <DialOutings outings={model.outings} />
      </svg>
      <figcaption className="muted">
        Noon is at the top, midnight at the bottom. The centre shows the day’s AQI estimate.
      </figcaption>
    </figure>
  );
}
