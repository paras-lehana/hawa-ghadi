/**
 * The other ways of doing an outing that the engine weighed, best first.
 *
 * Responsibility: show start time, travel mode, the dose, what the trip adds to the street and the
 * extra minutes for each alternative, so "Why this?" shows what was not chosen and why a cleaner
 * hour or a different mode lost. Boundary: draws `RoutineOption`s as given.
 */
import type { ReactElement } from 'react';
import type { RoutineOption } from '@hawa-ghadi/core/schemas';
import { TRAVEL_MODE_LABELS } from '../../../lib/labels';
import { formatAmount } from '../../../lib/plan/numbers';

export interface AlternativesTableProps {
  readonly alternatives: readonly RoutineOption[];
}

export function AlternativesTable({ alternatives }: AlternativesTableProps): ReactElement | null {
  if (alternatives.length === 0) return null;
  return (
    <div className="hours__scroll">
      <table className="hours__table">
        <caption>Other options we weighed, best first</caption>
        <thead>
          <tr>
            <th scope="col">Start</th>
            <th scope="col">How</th>
            <th scope="col">Dose µg</th>
            <th scope="col">To the street, PM2.5 g</th>
            <th scope="col">Extra minutes</th>
          </tr>
        </thead>
        <tbody>
          {alternatives.map((option) => (
            <tr key={`${option.start}-${option.mode}`}>
              <th scope="row">{option.start}</th>
              <td>{TRAVEL_MODE_LABELS[option.mode]}</td>
              <td>{formatAmount(option.doseUg.mid)}</td>
              <td>{formatAmount(option.emitPm25G.mid)}</td>
              <td>{option.extraMinutes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
