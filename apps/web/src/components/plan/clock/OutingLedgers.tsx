/**
 * The two ledgers on one outing: Breathe less (each person's dose) and Emit less (the street).
 *
 * Responsibility: for the suggested way against the current one, show every person's inhaled PM2.5
 * as a range with the saving, then what the trip adds to the street (PM2.5 and CO2), the time and
 * the one-way cost. A choice that makes nothing better says so in the same words. Boundary: draws
 * the decision's own options; the only arithmetic is the saving between two engine values.
 */
import type { ReactElement } from 'react';
import type { Decision, Household } from '@hawa-ghadi/core/schemas';
import { formatAmount, formatRupees, formatShare, midWithRange } from '../../../lib/plan/numbers';
import { savedDoses } from '../../../lib/plan/plan-view';

export interface OutingLedgersProps {
  readonly decision: Decision;
  readonly household: Household;
}

function minutesWords(minutes: number): string {
  if (minutes === 0) return 'The same time as today’s way';
  return minutes > 0
    ? `${minutes} min longer than today’s way`
    : `${-minutes} min quicker than today’s way`;
}

export function OutingLedgers({ decision, household }: OutingLedgersProps): ReactElement {
  const { current, suggested } = decision;
  return (
    <div className="ledgers">
      <section className="ledger" aria-label="Breathe less">
        <h4>Breathe less</h4>
        <ul className="plain-list" role="list">
          {savedDoses(household, decision).map((line) => (
            <li key={line.personId}>
              <strong>{line.name}</strong>: {midWithRange(line.current, 'µg')} now →{' '}
              {midWithRange(line.suggested, 'µg')}
              {line.savedUg > 0
                ? `, ${formatAmount(line.savedUg)} µg less (${formatShare(line.savedPct)})`
                : ', no change'}
            </li>
          ))}
        </ul>
      </section>
      <section className="ledger" aria-label="Emit less">
        <h4>Emit less</h4>
        <dl className="ledger__facts">
          <dt>To the street, PM2.5</dt>
          <dd>
            {midWithRange(current.emitPm25G, 'g')} now → {midWithRange(suggested.emitPm25G, 'g')}
          </dd>
          <dt>Carbon dioxide</dt>
          <dd>
            {midWithRange(current.emitCo2Kg, 'kg')} now → {midWithRange(suggested.emitCo2Kg, 'kg')}
          </dd>
          <dt>Time</dt>
          <dd>{minutesWords(suggested.extraMinutes)}</dd>
          {suggested.costInr === null ? null : (
            <>
              <dt>One-way cost</dt>
              <dd>
                {current.costInr === null ? '' : `${formatRupees(current.costInr)} now → `}
                {formatRupees(suggested.costInr)}
              </dd>
            </>
          )}
        </dl>
      </section>
    </div>
  );
}
