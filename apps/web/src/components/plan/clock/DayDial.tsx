/**
 * The air clock: a 24-hour dial of the day's PM2.5 with the family's outings on a track.
 *
 * Responsibility: a bar per hour (taller means more PM2.5, coloured by category and outlined in
 * ink, so colour is never the only cue), the cleanest and worst windows on an inner rail, and each
 * outing's markers. Boundary: draws the `DialModel` with SVG attributes only (no inline style,
 * CSP); the table below the dial carries the same hours for anyone who cannot use the picture.
 */
import type { ReactElement } from 'react';
import { MINUTES_PER_HOUR, type DaySummary } from '@hawa-ghadi/core/schemas';
import {
  DIAL_CENTRE,
  DIAL_FACE_RADIUS,
  DIAL_LABEL_HOURS,
  DIAL_LABEL_RADIUS,
  DIAL_NOTE_Y,
  DIAL_SIZE,
  DIAL_VALUE_Y,
  pointAt,
} from '../../../lib/plan/dial-geometry';
import type { DialModel } from '../../../lib/plan/dial-model';
import { hourStart } from '../../../lib/plan/time';
import { CATEGORY_WORDS } from '../../../lib/plan/words';
import { DialOutings } from './DialOutings';

export interface DayDialProps {
  readonly model: DialModel;
  readonly summary: DaySummary;
}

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
        <circle className="dial__face" cx={DIAL_CENTRE} cy={DIAL_CENTRE} r={DIAL_FACE_RADIUS} />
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
        {DIAL_LABEL_HOURS.map((hour) => {
          const at = pointAt(hour * MINUTES_PER_HOUR, DIAL_LABEL_RADIUS);
          return (
            <text key={hour} className="dial__hour" x={at.x} y={at.y}>
              {hourStart(hour)}
            </text>
          );
        })}
        <text className="dial__centre" x={DIAL_CENTRE} y={DIAL_VALUE_Y}>
          {summary.aqi}
        </text>
        <text className="dial__centre-note" x={DIAL_CENTRE} y={DIAL_NOTE_Y}>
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
