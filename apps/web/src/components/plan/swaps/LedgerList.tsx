/** A weekly ledger as a short list: breathing, street PM2.5, carbon dioxide and, if given, money. */
import type { ReactElement } from 'react';
import { type WeeklyCost, type WeeklyLedger, ledgerLines } from '../../../lib/plan/ledger-lines';

export interface LedgerListProps {
  readonly ledger: WeeklyLedger;
  /** The money line; left out where money does not apply (the whole plan). */
  readonly cost?: WeeklyCost;
}

export function LedgerList({ ledger, cost }: LedgerListProps): ReactElement {
  return (
    <ul className="ledger-list">
      {ledgerLines(ledger, cost).map((line) => (
        <li key={line.label}>
          <strong>{line.label}</strong> {line.words}
        </li>
      ))}
    </ul>
  );
}
