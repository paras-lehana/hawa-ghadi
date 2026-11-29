/**
 * "Inside your plan": a preview of the plan's tabs in their order, as a bento of small pictures,
 * the air clock tile the largest because the clock is the plan's centre. The words say what each
 * tab does; the plan itself shows the numbers with their sources.
 */
import type { ReactElement } from 'react';
import { PanelList } from '../ui/PanelList';
import { IndoorArt, MiniClockArt, NoticeArt, SwapArt } from './TileArt';
import { HOME_CLOCK } from './typical-clock';
import '../../styles/story.css';

const TILES = [
  [
    'Air clock',
    'Today and tomorrow on one dial: the cleanest and worst hours, each outing on its track, and the flexible ones moved to a cleaner hour.',
    HOME_CLOCK === undefined ? null : <MiniClockArt clock={HOME_CLOCK} />,
  ],
  [
    'Indoor air',
    'Whether your purifier can keep the bedroom clean, when to air the rooms, and a carbon-monoxide warning if you heat with an angithi.',
    <IndoorArt />,
  ],
  [
    'Swaps',
    'Go by metro, cook on induction, seal the window gaps. Tick a swap and the weekly totals show what it keeps out of your lungs and off your street.',
    <SwapArt />,
  ],
  [
    'Community notice',
    'Activity windows for a society or school, the GRAP stage the forecast implies for Delhi NCR, and links to share it on WhatsApp or Gmail, print it or add it to Calendar.',
    <NoticeArt />,
  ],
] as const;

export function PlanGives(): ReactElement {
  return (
    <section className="story" aria-labelledby="inside-heading">
      <h2 id="inside-heading">Inside your plan</h2>
      <PanelList className="bento" panels={TILES} />
    </section>
  );
}
