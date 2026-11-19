/**
 * The Swaps tab: ranked sustainable alternatives and a "what if" for the weekly ledger.
 *
 * Responsibility: list the swaps best first, let the family tick the ones they would try (one per
 * group, so a change is never counted twice) and announce the new weekly totals to screen readers
 * as they change. The whole plan's weekly ledger is shown beside the what-if. Boundary: totals are
 * the engine's weekly ranges added up; no swap's figures are recomputed.
 */
import { type ReactElement, useMemo, useState } from 'react';
import type { Budget, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { BUDGET_LABELS } from '../../../lib/labels';
import { rankSwaps, swapTotals, toggleSwap } from '../../../lib/plan/swap-totals';
import { LedgerList } from './LedgerList';
import { SwapRow } from './SwapRow';

export interface SwapsTabProps {
  readonly plan: HouseholdPlan;
  /** The household's budget: with nothing to spend, swaps that cost money are hidden, and the empty state says so. */
  readonly budget?: Budget | undefined;
}

/** Why no swap is listed: a budget of nothing hides every swap with a price, which is most of them. */
function EmptySwaps({ budget }: { readonly budget: Budget | undefined }): ReactElement {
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
  const count = swaps.filter((swap) => ticked.has(swap.id)).length;
  return (
    <div className="swaps">
      <h2>Swaps</h2>
      <p className="lede">
        Tick the swaps you would try and see what a week of them changes. Each choice can have
        trade-offs, so both ledgers are shown.
      </p>
      <section className="card swaps__totals" aria-labelledby="totals-heading">
        <h3 id="totals-heading">Your what-if, per week</h3>
        <div role="status" aria-live="polite" aria-atomic="true">
          {count === 0 ? (
            <p className="muted">Nothing ticked yet.</p>
          ) : (
            <>
              <p>
                {count} {count === 1 ? 'swap' : 'swaps'} ticked:
              </p>
              <LedgerList
                breatheLessUg={totals.breatheLessUg}
                emitLessPm25G={totals.emitLessPm25G}
                emitLessCo2Kg={totals.emitLessCo2Kg}
                costInr={totals.costInr}
                unpriced={totals.unpriced}
              />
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
        <LedgerList
          breatheLessUg={plan.ledger.breatheLessUgPerWeek}
          emitLessPm25G={plan.ledger.emitLessPm25GPerWeek}
          emitLessCo2Kg={plan.ledger.emitLessCo2KgPerWeek}
        />
      </section>
    </div>
  );
}
