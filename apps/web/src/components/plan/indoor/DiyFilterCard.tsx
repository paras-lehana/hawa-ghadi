/**
 * A low-cost filter to build: the box-fan filter (a Corsi–Rosenthal box).
 *
 * Responsibility: tell a family with no purifier, or a small one, about the do-it-yourself option
 * and open a YouTube search for how to build it (a plain search link: no embed, no script, no key).
 * Boundary: copy and a link only; the plan's purifier numbers are on the purifier card.
 */
import type { ReactElement } from 'react';
import { youtubeSearchLink } from '@hawa-ghadi/core/integrations';

const DIY_FILTER_SEARCH = 'Corsi-Rosenthal box fan air filter DIY';

export function DiyFilterCard(): ReactElement {
  return (
    <section className="card" aria-labelledby="diy-heading">
      <h3 id="diy-heading">Build a filter with a box fan</h3>
      <p>
        A box fan with furnace filters taped around it (a Corsi–Rosenthal box) is a low-cost way to
        add clean air to a room. If you build one, run it in the bedroom on the hours above.
      </p>
      <a
        className="button"
        href={youtubeSearchLink(DIY_FILTER_SEARCH)}
        target="_blank"
        rel="noreferrer noopener"
      >
        Watch how to build one (YouTube search)
      </a>
    </section>
  );
}
