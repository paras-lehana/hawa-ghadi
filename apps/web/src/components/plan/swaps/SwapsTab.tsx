/**
 * The Swaps tab: sustainable alternatives best first, a "what if" where the family ticks the ones
 * they would try (one per group, so no change counts twice) with the weekly totals announced as
 * they change, and the whole plan's weekly ledger.
 */
import { type ReactElement, useMemo, useState } from 'react';
import type { Budget, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { BUDGET_LABELS } from '../../../lib/labels';
import {
  NOTHING_TICKED,
  rankSwaps,
  swapTotals,
  tickedWords,
  toggleSwap,
} from '../../../lib/plan/swap-totals';
import { LedgerList } from './LedgerList';
import { SwapRow } from './SwapRow';

export interface SwapsTabProps {
  readonly plan: HouseholdPlan;
  /** With nothing to spend, swaps that cost money are hidden, and the empty state says so. */
  readonly budget: Budget;
}

/** Why no swap is listed: a budget of nothing hides every swap with a price, which is most of them. */
function EmptySwaps({ budget }: { readonly budget: Budget }): ReactElement {
  if (budget === 'no-spend') {
    return (
      <p className="notice">
        No free swaps apply to your household yet. Swaps that cost money are hidden because “What
        you can spend on cleaner air” is set to “{BUDGET_LABELS['no-spend']}”. Change it in your
        family’s details to see them.
      </p>
    );
  }
  return (
    <p className="notice">No swaps apply to your household yet. Add outings or home details.</p>
  );
}

export function SwapsTab({ plan, budget }: SwapsTabProps): ReactElement {
  const swaps = useMemo(() => rankSwaps(plan.swaps), [plan.swaps]);
  const [ticked, setTicked] = useState<ReadonlySet<string>>(new Set());
  const totals = swapTotals(swaps, ticked);
  return (
    <div className="swaps">
      <h2>Swaps</h2>
      <p className="lede">
        Tick the swaps you would try and see what a week of them changes. Each choice can have
        trade-offs, so both ledgers are shown.
      </p>
      <section className="card swaps__totals" aria-labelledby="totals-heading">
        <h3 id="totals-heading">Your what-if, per week</h3>
        {/* The visible totals are the live region, so each change is read out once. */}
        <div role="status" aria-live="polite" aria-atomic="true">
          {totals.count === 0 ? (
            <p className="muted">{NOTHING_TICKED}</p>
          ) : (
            <>
              <p>{tickedWords(totals.count)}</p>
              <LedgerList ledger={totals.ledger} cost={totals.cost} />
            </>
          )}
        </div>
      </section>
      {swaps.length === 0 ? (
        <EmptySwaps budget={budget} />
      ) : (
        <ul className="plain-list swaps__list" role="list">
          {swaps.map((swap) => (
            <SwapRow
              key={swap.id}
              swap={swap}
              checked={ticked.has(swap.id)}
              onChange={(on) => setTicked(toggleSwap(ticked, swap, swaps, on))}
            />
          ))}
        </ul>
      )}
      <section className="card" aria-labelledby="whole-heading">
        <h3 id="whole-heading">The whole plan, per week</h3>
        <p className="muted">
          Every suggested time change and swap together, without counting any change twice.
        </p>
        <LedgerList ledger={plan.ledger} />
      </section>
    </div>
  );
}
