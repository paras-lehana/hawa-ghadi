/**
 * Smoke sources to cut at home, each with what it adds and what to do.
 *
 * Responsibility: list the family's own indoor habits (incense, coils, smoking, candles, angithi,
 * kerosene heater, frying, dry sweeping) with the extra PM2.5 each adds while it burns, as a
 * day-average range, and the engine's advice. A carbon-monoxide habit is marked in words, not by
 * colour. Boundary: draws `IndoorPlan.sourceCuts`; the habits come from the family's form.
 */
import type { ReactElement } from 'react';
import { HABIT_PROFILE } from '@hawa-ghadi/core/domain';
import type { IndoorPlan } from '@hawa-ghadi/core/schemas';
import { INDOOR_HABIT_LABELS } from '../../../lib/labels';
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
                {HABIT_PROFILE[cut.habit].co ? ' · carbon monoxide risk' : ''}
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
