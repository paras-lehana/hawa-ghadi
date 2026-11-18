/**
 * The cleanest and the worst stretches of the day, as sentences.
 *
 * Responsibility: name the windows the engine found (hours ranked by hourly PM2.5, not by AQI,
 * because the Indian AQI is a 24-hour figure) with their mean PM2.5, hourly AQI estimate and
 * category in words. Boundary: draws `AirWindow`s; it never picks or ranks hours itself.
 */
import type { ReactElement } from 'react';
import type { AirWindow } from '@hawa-ghadi/core/schemas';
import { formatAmount } from '../../../lib/plan/numbers';
import { spanWords } from '../../../lib/plan/time';
import { CATEGORY_WORDS } from '../../../lib/plan/words';

export interface WindowsListProps {
  readonly cleanest: readonly AirWindow[];
  readonly worst: readonly AirWindow[];
}

function Entry({ item }: { readonly item: AirWindow }): ReactElement {
  return (
    <li>
      <strong>{spanWords(item)}</strong>: PM2.5 about {formatAmount(item.meanPm25)} µg/m³, hourly
      estimate {item.meanAqi} ({CATEGORY_WORDS[item.category]})
    </li>
  );
}

export function WindowsList({ cleanest, worst }: WindowsListProps): ReactElement {
  return (
    <section className="windows" aria-labelledby="windows-heading">
      <h2 id="windows-heading">Cleanest and worst hours</h2>
      <div className="windows__grid">
        <div className="windows__cleanest">
          <h3>Cleanest</h3>
          <ul>
            {cleanest.map((item) => (
              <Entry key={item.start} item={item} />
            ))}
          </ul>
        </div>
        <div className="windows__worst">
          <h3>Worst</h3>
          <ul>
            {worst.map((item) => (
              <Entry key={item.start} item={item} />
            ))}
          </ul>
        </div>
      </div>
      <p className="muted">Hours are ranked by that hour’s PM2.5; the hourly AQI is an estimate.</p>
    </section>
  );
}
