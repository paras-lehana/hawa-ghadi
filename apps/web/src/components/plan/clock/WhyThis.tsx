/**
 * "Why this?" under every outing card: a native disclosure (keyboard and screen-reader friendly
 * with no script) that opens to the rule, inputs, formula, sources and grade behind the suggestion,
 * and the alternatives the engine weighed.
 */
import type { ReactElement } from 'react';
import type { Decision, HouseholdPlan } from '@hawa-ghadi/core/schemas';
import { traceFor } from '../../../lib/plan/plan-view';
import { AlternativesTable } from './AlternativesTable';
import { TraceBlock } from './TraceBlock';

export interface WhyThisProps {
  readonly plan: HouseholdPlan;
  readonly decision: Decision;
}

export function WhyThis({ plan, decision }: WhyThisProps): ReactElement {
  const entries = traceFor(plan, decision.traceIds);
  return (
    <details className="why-this">
      <summary>Why this?</summary>
      <div className="why-this__body">
        {entries.length === 0 ? (
          <p>{decision.reason}</p>
        ) : (
          entries.map((entry) => <TraceBlock key={entry.id} entry={entry} />)
        )}
        <AlternativesTable alternatives={decision.alternatives} />
      </div>
    </details>
  );
}
