/**
 * The bedroom purifier: is it the right size, and when to run it on high.
 *
 * Responsibility: say whether the family's purifier (or having none) suits the bedroom, the
 * clean-air delivery rate the room needs, the estimated overnight bedroom PM2.5 with and without
 * the plan as ranges, and the hours to run on high. Boundary: draws `IndoorPlan`; the estimate is
 * the engine's field-derated one, so it never claims a perfect filter.
 */
import type { ReactElement } from 'react';
import type { IndoorPlan } from '@hawa-ghadi/core/schemas';
import { hourRuns } from '../../../lib/plan/indoor-view';
import { formatAmount, midWithRange } from '../../../lib/plan/numbers';
import { PURIFIER_WORDS } from '../../../lib/plan/words';

export interface PurifierCardProps {
  readonly indoor: IndoorPlan;
}

export function PurifierCard({ indoor }: PurifierCardProps): ReactElement {
  const runs = hourRuns(indoor.runOnHigh);
  return (
    <section className="card" aria-labelledby="purifier-heading">
      <h3 id="purifier-heading">Bedroom purifier</h3>
      <p>
        <strong>{PURIFIER_WORDS[indoor.purifierStatus]}.</strong> The bedroom holds about{' '}
        {formatAmount(indoor.roomVolumeM3)} m³ of air, so it needs a clean-air delivery rate (CADR)
        of about <strong>{formatAmount(indoor.neededCadrM3h)} m³/h</strong>.
      </p>
      <dl className="ledger__facts">
        <dt>Overnight bedroom PM2.5, as things are</dt>
        <dd>{midWithRange(indoor.bedroomPm25Without, 'µg/m³')}</dd>
        <dt>Overnight bedroom PM2.5, with the plan</dt>
        <dd>{midWithRange(indoor.bedroomPm25With, 'µg/m³')}</dd>
        {indoor.purifierStatus === 'none' ? null : (
          <>
            <dt>Run on high</dt>
            <dd>{runs.length === 0 ? 'No extra hours needed' : runs.join(', ')}</dd>
          </>
        )}
      </dl>
      <p className="muted">
        Estimates: real homes with purifiers usually do less well than the textbook model, so the
        plan counts only part of the filter’s rated benefit.
      </p>
    </section>
  );
}
