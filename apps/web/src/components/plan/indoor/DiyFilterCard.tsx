/**
 * The do-it-yourself box-fan filter (a Corsi–Rosenthal box), with a plain YouTube search link for
 * how to build one: no embed, no script, no key.
 */
import type { ReactElement } from 'react';
import { youtubeSearchLink } from '@hawa-ghadi/core/integrations';
import { ExternalLink } from '../../ui/ExternalLink';

const DIY_FILTER_SEARCH = 'Corsi-Rosenthal box fan air filter DIY';

export function DiyFilterCard(): ReactElement {
  return (
    <section className="card" aria-labelledby="diy-heading">
      <h3 id="diy-heading">Build a filter with a box fan</h3>
      <p>
        A box fan with furnace filters taped around it (a Corsi–Rosenthal box) is a low-cost way to
        add clean air to a room. If you build one, run it in the bedroom on the hours above.
      </p>
      <ExternalLink className="button" href={youtubeSearchLink(DIY_FILTER_SEARCH)}>
        Watch how to build one (YouTube search)
      </ExternalLink>
    </section>
  );
}
