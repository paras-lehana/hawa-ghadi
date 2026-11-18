/**
 * The two ledgers as four plain lines, per week: breathing, street PM2.5, carbon dioxide, money.
 *
 * Responsibility: one wording for a swap and for the what-if totals. A line that makes things
 * worse says "adds" instead of showing a minus sign, so a trade-off (induction cooking cuts indoor
 * smoke but adds carbon dioxide on today's grid) is visible, not hidden. Boundary: draws ranges and
 * a rupee figure as given; nothing is computed here.
 */
import type { ReactElement } from 'react';
import type { Range } from '@hawa-ghadi/core/schemas';
import { formatRupees, ledgerWords } from '../../../lib/plan/numbers';

export interface LedgerListProps {
  readonly breatheLessUg: Range;
  readonly emitLessPm25G: Range;
  readonly emitLessCo2Kg: Range;
  /** ₹ per week, positive = costs more; null when no price is known; left out, no money line. */
  readonly costInr?: number | null;
  /** Ticked swaps with no known price (only for totals). */
  readonly unpriced?: number;
}

function costWords(costInr: number | null, unpriced: number): string {
  if (costInr === null) return 'cost not known';
  const base =
    costInr >= 0
      ? `costs ${formatRupees(costInr)} more a week`
      : `saves ${formatRupees(-costInr)} a week`;
  return unpriced > 0 ? `${base} (${unpriced} with no known price are not counted)` : base;
}

export function LedgerList({
  breatheLessUg,
  emitLessPm25G,
  emitLessCo2Kg,
  costInr,
  unpriced = 0,
}: LedgerListProps): ReactElement {
  return (
    <ul className="ledger-list">
      <li>
        <strong>Breathe less:</strong> {ledgerWords(breatheLessUg, 'µg', 'keeps out')} a week
      </li>
      <li>
        <strong>Emit less, PM2.5:</strong> {ledgerWords(emitLessPm25G, 'g', 'keeps off the street')}{' '}
        a week
      </li>
      <li>
        <strong>Emit less, CO₂:</strong> {ledgerWords(emitLessCo2Kg, 'kg', 'saves')} a week
      </li>
      {costInr === undefined ? null : (
        <li>
          <strong>Money:</strong> {costWords(costInr, unpriced)}
        </li>
      )}
    </ul>
  );
}
