/**
 * The family's smoky habits indoors: the extra PM2.5 each adds while it burns (a day-average
 * range) and the engine's advice. A carbon-monoxide risk is said in words, not only by colour.
 */
import type { ReactElement } from 'react';
import type { IndoorPlan } from '@hawa-ghadi/core/schemas';
import { INDOOR_HABIT_LABELS } from '../../../lib/labels';
import { isCarbonMonoxideRisk } from '../../../lib/plan/indoor-view';
import { midWithRange } from '../../../lib/plan/numbers';

export interface SourceCutsProps {
  readonly cuts: IndoorPlan['sourceCuts'];
}

export function SourceCuts({ cuts }: SourceCutsProps): ReactElement {
  return (
    <section className="card" aria-labelledby="sources-heading">
      <h3 id="sources-heading">Smoke to cut at home</h3>
      {cuts.length === 0 ? (
        <p>You told us of no smoky habits indoors, so there is nothing to cut.</p>
      ) : (
        <ul className="plain-list cuts" role="list">
          {cuts.map((cut) => (
            <li key={cut.habit}>
              <h4>
                {INDOOR_HABIT_LABELS[cut.habit]}
                {isCarbonMonoxideRisk(cut.habit) ? ' · carbon monoxide risk' : ''}
              </h4>
              <p>
                Adds about {midWithRange(cut.addsPm25, 'µg/m³')} to the day’s indoor PM2.5 while it
                burns.
              </p>
              <p>{cut.advice}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
