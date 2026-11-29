/**
 * An outing's two ledgers, now against the suggestion: Breathe less (each person's inhaled PM2.5
 * and the saving) and Emit less (what the trip adds to the street, the time and the one-way cost).
 */
import type { ReactElement } from 'react';
import type { Decision, Range } from '@hawa-ghadi/core/schemas';
import { formatAmount, formatRupees, formatShare, midWithRange } from '../../../lib/plan/numbers';
import { savedDoses } from '../../../lib/plan/plan-view';
import { usePlanContext } from '../plan-context';

export interface OutingLedgersProps {
  readonly decision: Decision;
}

function minutesWords(minutes: number): string {
  if (minutes === 0) return 'The same time as today’s way';
  return minutes > 0
    ? `${minutes} min longer than today’s way`
    : `${-minutes} min quicker than today’s way`;
}

/** What the trip adds to the street now against the suggestion; a walk that adds nothing says so. */
function emitWords(current: Range, suggested: Range, unit: string): string {
  const none = [current, suggested].every(
    (range) => range.low === 0 && range.mid === 0 && range.high === 0,
  );
  return none
    ? 'Nothing, now or as suggested'
    : `${midWithRange(current, unit)} now → ${midWithRange(suggested, unit)}`;
}

export function OutingLedgers({ decision }: OutingLedgersProps): ReactElement {
  const { household } = usePlanContext();
  const { current, suggested } = decision;
  return (
    <div className="ledgers">
      <section className="ledger">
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
      <section className="ledger">
        <h4>Emit less</h4>
        <dl className="ledger__facts">
          <dt>To the street, PM2.5</dt>
          <dd>{emitWords(current.emitPm25G, suggested.emitPm25G, 'g')}</dd>
          <dt>Carbon dioxide</dt>
          <dd>{emitWords(current.emitCo2Kg, suggested.emitCo2Kg, 'kg')}</dd>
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
