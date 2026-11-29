/**
 * The face of the home page's air clocks: a disc just larger than the tallest bar, the 24 hour bars
 * in their CPCB colours with ink outlines, and the cleanest window on the rail. The hero's clock
 * and the plan preview's small one both draw it, inside an SVG on the plan dial's coordinates.
 */
import type { ReactElement } from 'react';
import { DIAL_CENTRE, DIAL_OUTER_RADIUS } from '../../lib/plan/dial-geometry';
import type { TypicalClock } from './typical-clock';
import '../../styles/hero-art.css';

/** The face stops just outside the tallest bar, so whatever lies behind shows round it. */
const FACE_RADIUS = DIAL_OUTER_RADIUS + 4;

export interface ClockRingProps {
  readonly clock: TypicalClock;
}

export function ClockRing({ clock }: ClockRingProps): ReactElement {
  return (
    <>
      <circle className="clock-ring__face" cx={DIAL_CENTRE} cy={DIAL_CENTRE} r={FACE_RADIUS} />
      <g className="clock-ring__bars">
        {clock.bars.map((bar) => (
          <path key={bar.hour} className="clock-ring__bar" d={bar.path} fill={bar.fill} />
        ))}
      </g>
      <g className="clock-ring__window">
        <path className="clock-ring__window-glow" d={clock.window.arc} />
        <path className="clock-ring__window-line" d={clock.window.arc} />
      </g>
    </>
  );
}
