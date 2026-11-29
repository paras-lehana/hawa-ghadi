/**
 * The pictures for "How it works": a family described in its own words, the air read where it
 * lives, and an outing hopping along the day to a cleaner hour. Decorative (each step's text says
 * the same); drawn in the shared art styles with SVG attributes only.
 */
import type { ReactElement } from 'react';
import { hourStart } from '../../lib/plan/time';
import { ArtFrame } from '../ui/ArtFrame';
import type { ClockBar } from './typical-clock';
import '../../styles/art.css';

/** The day strip: one cell per hour across the frame. */
const STRIP_LEFT = 8;
const CELL_WIDTH = 6;
const STRIP_TOP = 66;
const STRIP_HEIGHT = 20;
/** The picture's outing: the morning walk moved into the afternoon gap. */
const WALK_FROM_HOUR = 8;
const WALK_TO_HOUR = 15;

export function DescribeArt(): ReactElement {
  return (
    <ArtFrame>
      <path
        className="art__paper"
        d="M14 6h112a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H50l-16 13V50H14A10 10 0 0 1 4 40V16A10 10 0 0 1 14 6z"
      />
      <text className="art__words" x="14" y="24">
        Dadi ko asthma hai.
      </text>
      <text className="art__words" x="14" y="40">
        Bus 7:15 pe…
      </text>
      <circle className="art__paper art__dusk" cx="98" cy="74" r="7" />
      <path className="art__paper art__dusk" d="M86 108v-12a12 12 0 0 1 24 0v12z" />
      <circle className="art__paper art__sky" cx="124" cy="66" r="8" />
      <path className="art__paper art__sky" d="M110 108V92a14 14 0 0 1 28 0v16z" />
      <circle className="art__paper art__sun" cx="146" cy="84" r="6" />
      <path className="art__paper art__sun" d="M137 108v-8a9 9 0 0 1 18 0v8z" />
    </ArtFrame>
  );
}

export function ForecastArt(): ReactElement {
  return (
    <ArtFrame>
      <rect className="art__paper art__sky" x="4" y="4" width="152" height="104" rx="14" />
      <path
        className="art__haze"
        d="M4 52c24-8 44 6 70 0s52-10 82 0v18c-30-10-56-4-82 2s-46-6-70 2z"
      />
      <path
        className="art__city"
        d="M16 108V88h10V78h8v12h8V72h12v18h6V82h10v10h8V66h4v-6h4v6h4v26h10V80h12v12h6V74h10v18h8V86h8v22z"
      />
      <path className="art__line" d="M12 30c18-4 26 26 50 30s30-20 46-22 20 10 40 2" />
      <path
        className="art__paper art__accent"
        d="M112 22a8 8 0 0 1 16 0c0 7-8 14-8 14s-8-7-8-14z"
      />
    </ArtFrame>
  );
}

export interface MoveArtProps {
  readonly bars: readonly ClockBar[];
}

/** The centre of an hour's cell in the day strip. */
function cellCentre(hour: number): number {
  return STRIP_LEFT + (hour + 0.5) * CELL_WIDTH;
}

export function MoveArt({ bars }: MoveArtProps): ReactElement {
  const from = cellCentre(WALK_FROM_HOUR);
  const to = cellCentre(WALK_TO_HOUR);
  return (
    <ArtFrame>
      {bars.map((bar) => (
        <rect
          key={bar.hour}
          className="art__cell"
          x={STRIP_LEFT + bar.hour * CELL_WIDTH}
          y={STRIP_TOP}
          width={CELL_WIDTH}
          height={STRIP_HEIGHT}
          fill={bar.fill}
        />
      ))}
      <path className="art__line" d={`M${from} 56C${from} 22 ${to} 22 ${to} 52m-5-6 5 6 5-6`} />
      <circle className="art__paper art__faded" cx={from} cy="58" r="5" />
      <circle className="art__paper art__accent" cx={to} cy="58" r="6" />
      <text className="art__words art__words--small" x={from} y="102">
        {hourStart(WALK_FROM_HOUR)}
      </text>
      <text className="art__words art__words--small" x={to} y="102">
        {hourStart(WALK_TO_HOUR)}
      </text>
    </ArtFrame>
  );
}
