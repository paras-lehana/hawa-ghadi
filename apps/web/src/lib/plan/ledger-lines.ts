/**
 * The weekly ledger in words, one line each for breathing, street PM2.5, carbon dioxide and money.
 *
 * Responsibility: one wording for a swap, the what-if totals and the whole plan. A line that makes
 * things worse says "adds" instead of a minus sign, so a trade-off (induction cooking cuts smoke
 * but adds CO₂ on today's grid) stays visible. Boundary: words only; figures are the engine's.
 */
import type { HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { formatRupees, weeklyLedgerWords } from './numbers';

/** The three weekly ranges of a ledger; a swap carries the same fields as the plan's ledger. */
export type WeeklyLedger = HouseholdPlan['ledger'];

/** The money line of a ledger. */
export interface WeeklyCost {
  /** ₹ a week, positive when it costs more; null when the price is not known. */
  readonly inrPerWeek: number | null;
  /** Ticked swaps with no known price, which `inrPerWeek` leaves out. */
  readonly unpriced: number;
}

export interface LedgerLine {
  readonly label: string;
  readonly words: string;
}

/** The money words alone: a zero is "no extra running cost" (as core words it), never "costs ₹0". */
function moneyWords(inrPerWeek: number): string {
  if (inrPerWeek === 0) return 'no extra running cost';
  return inrPerWeek > 0
    ? `costs ${formatRupees(inrPerWeek)} more a week`
    : `saves ${formatRupees(-inrPerWeek)} a week`;
}

function costWords({ inrPerWeek, unpriced }: WeeklyCost): string {
  if (inrPerWeek === null) return 'cost not known';
  const base = moneyWords(inrPerWeek);
  return unpriced > 0 ? `${base} (${unpriced} with no known price are not counted)` : base;
}

/**
 * The ledger's lines, with the money line when a cost is given.
 * @example
 * ledgerLines(plan.ledger)[0]; // { label: 'Breathe less:', words: 'keeps out 1,240 µg (…) a week' }
 */
export function ledgerLines(ledger: WeeklyLedger, cost?: WeeklyCost): readonly LedgerLine[] {
  const lines: LedgerLine[] = [
    {
      label: 'Breathe less:',
      words: weeklyLedgerWords(ledger.breatheLessUgPerWeek, 'µg', 'keeps out'),
    },
    {
      label: 'Emit less, PM2.5:',
      words: weeklyLedgerWords(ledger.emitLessPm25GPerWeek, 'g', 'keeps off the street'),
    },
    {
      label: 'Emit less, CO₂:',
      words: weeklyLedgerWords(ledger.emitLessCo2KgPerWeek, 'kg', 'saves'),
    },
  ];
  return cost === undefined ? lines : [...lines, { label: 'Money:', words: costWords(cost) }];
}
