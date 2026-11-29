/**
 * The pictures for "Inside your plan", one per plan tab: the air clock with a walk moved into the
 * cleanest window, a swap with its two ledgers, a home with its purifier and airing window, and the
 * community notice with its share bubble. Decorative; the tiles' text says the same.
 */
import type { ReactElement } from 'react';
import { MINUTES_PER_HOUR, minutesOfDay } from '@hawa-ghadi/core/schemas';
import { DIAL_SIZE, DIAL_TRACK_RADIUS, arcPath, pointAt } from '../../lib/plan/dial-geometry';
import { ArtFrame } from '../ui/ArtFrame';
import { ClockRing } from './ClockRing';
import type { TypicalClock } from './typical-clock';
import '../../styles/art.css';

/** The walk the small clock moves: the sample family's evening walk, into the cleanest window. */
const EVENING_WALK_MINUTE = 18 * MINUTES_PER_HOUR;
const WALK_DOT_RADIUS = 11;
/** The notice's three activity rows. */
const NOTICE_ROWS = [38, 58, 78] as const;

export interface MiniClockArtProps {
  readonly clock: TypicalClock;
}

export function MiniClockArt({ clock }: MiniClockArtProps): ReactElement {
  const to = minutesOfDay(clock.window.start);
  const was = pointAt(EVENING_WALK_MINUTE, DIAL_TRACK_RADIUS);
  const now = pointAt(to, DIAL_TRACK_RADIUS);
  return (
    <ArtFrame className="art art--dial" viewBox={`0 0 ${DIAL_SIZE} ${DIAL_SIZE}`}>
      <ClockRing clock={clock} />
      <path className="art__track" d={arcPath(to, EVENING_WALK_MINUTE, DIAL_TRACK_RADIUS)} />
      <circle className="art__paper art__faded" cx={was.x} cy={was.y} r={WALK_DOT_RADIUS - 2} />
      <circle className="art__paper art__accent" cx={now.x} cy={now.y} r={WALK_DOT_RADIUS} />
    </ArtFrame>
  );
}

export function SwapArt(): ReactElement {
  return (
    <ArtFrame>
      <path className="art__paper art__dusk" d="M8 54l9-16h26l11 16h6a6 6 0 0 1 6 6v8H8z" />
      <circle className="art__paper" cx="21" cy="68" r="6" />
      <circle className="art__paper" cx="51" cy="68" r="6" />
      <path className="art__line" d="M72 54h16m-6-6 6 6-6 6" />
      <rect className="art__paper art__sky" x="96" y="32" width="58" height="32" rx="9" />
      <path className="art__line" d="M104 42h10v8h-10zM122 42h10v8h-10zM140 42h8v8h-8zM92 72h66" />
      <rect className="art__clean" x="8" y="84" width="92" height="9" rx="4.5" />
      <rect className="art__accent" x="8" y="98" width="60" height="9" rx="4.5" />
      <text className="art__words" x="106" y="92">
        Breathe less
      </text>
      <text className="art__words" x="74" y="106">
        Emit less
      </text>
    </ArtFrame>
  );
}

export function IndoorArt(): ReactElement {
  return (
    <ArtFrame>
      <path className="art__paper" d="M18 52 80 10l62 42v56H18z" />
      <rect className="art__paper art__sky" x="32" y="60" width="34" height="30" rx="3" />
      <path className="art__line" d="M49 60v30M32 75h34" />
      <path className="art__line art__air" d="M2 64c5-4 9 4 14 0M2 78c5-4 9 4 14 0" />
      <rect className="art__paper art__sun" x="96" y="56" width="30" height="48" rx="8" />
      <circle className="art__paper" cx="111" cy="74" r="9" />
      <path className="art__line" d="M111 66v16M103 74h16M104 94h14" />
      <circle className="art__paper" cx="80" cy="36" r="9" />
      <path className="art__line" d="M80 30v6l4 3" />
    </ArtFrame>
  );
}

export function NoticeArt(): ReactElement {
  return (
    <ArtFrame>
      <path className="art__paper" d="M18 4h78l16 16v88H18z" />
      <path className="art__line" d="M96 4v16h16" />
      <rect className="art__ink" x="28" y="18" width="50" height="7" rx="3.5" />
      {NOTICE_ROWS.map((y) => (
        <g key={y}>
          <rect className="art__clean" x="28" y={y} width="22" height="10" rx="5" />
          <rect className="art__rule" x="56" y={y + 2} width="40" height="6" rx="3" />
        </g>
      ))}
      <path
        className="art__paper art__sky"
        d="M104 62h44a8 8 0 0 1 8 8v18a8 8 0 0 1-8 8h-24l-10 9v-9h-10a8 8 0 0 1-8-8V70a8 8 0 0 1 8-8z"
      />
      <path className="art__line" d="M116 80l6 6 13-13" />
    </ArtFrame>
  );
}
