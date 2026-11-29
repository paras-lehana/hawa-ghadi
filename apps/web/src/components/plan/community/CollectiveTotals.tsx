/**
 * What the whole group keeps off the street if some households switch their daily trip.
 *
 * Responsibility: say "if 40 of 200 households switch" with the weekly PM2.5 and CO2 as ranges, and
 * the honest framing that one family is a small share of a city's emissions. Boundary: draws
 * `CommunityAdvisory.collective` and the organiser's own input; the totals are the engine's.
 */
import type { ReactElement } from 'react';
import { articleFor } from '@hawa-ghadi/core';
import { SCALE_NOTE } from '@hawa-ghadi/core/domain';
import type { CommunityAdvisory, CommunityInput } from '@hawa-ghadi/core/schemas';
import { TRAVEL_MODE_LABELS } from '../../../lib/labels';
import { weeklyLedgerWords } from '../../../lib/plan/numbers';

export interface CollectiveTotalsProps {
  readonly collective: CommunityAdvisory['collective'];
  readonly input: CommunityInput;
}

export function CollectiveTotals({ collective, input }: CollectiveTotalsProps): ReactElement {
  return (
    <section className="card" aria-labelledby="collective-heading">
      <h4 id="collective-heading">Together, per week</h4>
      <p>
        If <strong>{collective.switchingHouseholds}</strong> of {input.households} households switch
        from {TRAVEL_MODE_LABELS[input.usualMode].toLowerCase()} to{' '}
        {TRAVEL_MODE_LABELS[input.switchTo].toLowerCase()} for {articleFor(input.tripKm)}{' '}
        {input.tripKm} km trip, two trips a day, five days:
      </p>
      <ul>
        <li>
          PM2.5: {weeklyLedgerWords(collective.emitLessPm25GPerWeek, 'g', 'keeps off the street')}
        </li>
        <li>Carbon dioxide: {weeklyLedgerWords(collective.emitLessCo2KgPerWeek, 'kg', 'saves')}</li>
      </ul>
      <p className="muted">{SCALE_NOTE}</p>
    </section>
  );
}
