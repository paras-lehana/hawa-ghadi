/**
 * The hero's air clock: a typical winter day on the plan's dial, a hand that sweeps once round the
 * day and settles on the cleanest two hours, and the sun on its daylight arc.
 *
 * Responsibility: draw a `TypicalClock` with SVG attributes only (the strict CSP allows no inline
 * style); the sky bezel behind it is the wrapper's CSS gradient. Boundary: decorative and hidden
 * from assistive technology, because the hero's caption says the same in words.
 */
import type { ReactElement } from 'react';
import { MINUTES_PER_HOUR } from '@hawa-ghadi/core/schemas';
import {
  DIAL_CENTRE,
  DIAL_FACE_RADIUS,
  DIAL_LABEL_HOURS,
  DIAL_LABEL_RADIUS,
  DIAL_SIZE,
  pointAt,
} from '../../lib/plan/dial-geometry';
import { hourStart } from '../../lib/plan/time';
import { ArtFrame } from '../ui/ArtFrame';
import { ClockRing } from './ClockRing';
import type { TypicalClock } from './typical-clock';
import '../../styles/hero-art.css';

/** The hand reaches past the shortest bars; its tail balances it behind the hub. */
const HAND_REACH = 122;
const HAND_TAIL = 20;
const HAND_HALF_WIDTH = 3.5;
const HUB_RADIUS = 7;
const SUN_RADIUS = 10;
const SUN_HALO_RADIUS = 17;
/** The name sits on the lower face, where a watch carries its maker's name. */
const MAKER_LINE_Y = DIAL_CENTRE + 32;

/** A slim needle pointing at noon, tapering from the hub to the tip. */
const HAND_PATH = [
  `M ${DIAL_CENTRE - HAND_HALF_WIDTH} ${DIAL_CENTRE + HAND_TAIL}`,
  `L ${DIAL_CENTRE - 1} ${DIAL_CENTRE - HAND_REACH}`,
  `L ${DIAL_CENTRE + 1} ${DIAL_CENTRE - HAND_REACH}`,
  `L ${DIAL_CENTRE + HAND_HALF_WIDTH} ${DIAL_CENTRE + HAND_TAIL}`,
  'Z',
].join(' ');

export interface AirClockArtProps {
  readonly clock: TypicalClock;
}

export function AirClockArt({ clock }: AirClockArtProps): ReactElement {
  const { sun } = clock;
  return (
    <div className="air-clock">
      <ArtFrame className="air-clock__svg" viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
        <circle className="air-clock__rim" cx={DIAL_CENTRE} cy={DIAL_CENTRE} r={DIAL_FACE_RADIUS} />
        <path className="air-clock__daylight" d={clock.daylightArc} />
        <g className="air-clock__sun">
          <circle className="air-clock__sun-halo" cx={sun.x} cy={sun.y} r={SUN_HALO_RADIUS} />
          <circle className="air-clock__sun-disc" cx={sun.x} cy={sun.y} r={SUN_RADIUS} />
        </g>
        <ClockRing clock={clock} />
        {DIAL_LABEL_HOURS.map((hour) => {
          const at = pointAt(hour * MINUTES_PER_HOUR, DIAL_LABEL_RADIUS);
          return (
            <text key={hour} className="air-clock__hour" x={at.x} y={at.y}>
              {hourStart(hour)}
            </text>
          );
        })}
        <text className="air-clock__maker" x={DIAL_CENTRE} y={MAKER_LINE_Y} lang="hi">
          हवा घड़ी
        </text>
        <g transform={`rotate(${clock.handDegrees} ${DIAL_CENTRE} ${DIAL_CENTRE})`}>
          <g className="air-clock__hand">
            <path className="air-clock__needle" d={HAND_PATH} />
            <circle className="air-clock__hub" cx={DIAL_CENTRE} cy={DIAL_CENTRE} r={HUB_RADIUS} />
          </g>
        </g>
      </ArtFrame>
    </div>
  );
}
