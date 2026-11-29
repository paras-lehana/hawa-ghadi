/**
 * What each person breathes in over the whole day, now and with the plan (indoors included), the
 * share the plan keeps out, and a cigarette equivalent that is always labelled "rough".
 */
import type { ReactElement } from 'react';
import { CIGARETTE_NOTE } from '@hawa-ghadi/core/domain';
import type { DoseLine } from '@hawa-ghadi/core/schemas';
import { AGE_BAND_LABELS } from '../../../lib/labels';
import { formatCigarettes, formatShare, midWithRange } from '../../../lib/plan/numbers';
import { personName } from '../../../lib/plan/plan-view';
import { usePlanContext } from '../plan-context';

export interface DoseLinesProps {
  readonly doses: readonly DoseLine[];
}

export function DoseLines({ doses }: DoseLinesProps): ReactElement | null {
  const { household } = usePlanContext();
  if (doses.length === 0) return null;
  return (
    <section className="doses" aria-labelledby="doses-heading">
      <h2 id="doses-heading">What each person breathes in today</h2>
      <ul className="plain-list doses__list" role="list">
        {doses.map((dose) => (
          <li key={dose.personId} className="card">
            <h3>
              {personName(household, dose.personId)}{' '}
              <span className="muted">· {AGE_BAND_LABELS[dose.ageBand]}</span>
            </h3>
            <p>
              {midWithRange(dose.currentUg, 'µg')} the way the day goes now;{' '}
              <strong>{midWithRange(dose.planUg, 'µg')}</strong> with the plan
              {dose.savedPct > 0 ? `, ${formatShare(dose.savedPct)} less.` : '.'}
            </p>
            <p className="muted">
              About {formatCigarettes(dose.cigarettesCurrent)} →{' '}
              {formatCigarettes(dose.cigarettesPlan)} cigarettes a day (rough).
            </p>
          </li>
        ))}
      </ul>
      <p className="muted">{CIGARETTE_NOTE}</p>
    </section>
  );
}
