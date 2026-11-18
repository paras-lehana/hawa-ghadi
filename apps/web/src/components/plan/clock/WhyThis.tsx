/**
 * "Why this?": the disclosure under every outing card.
 *
 * Responsibility: open to the rule, inputs, formula, sources and grade behind the suggestion, plus
 * the alternatives the engine weighed. A native <details> keeps it keyboard- and screen-reader
 * friendly with no script. Boundary: looks up the decision's trace entries in the plan; draws only.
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
    <details className="why">
      <summary>Why this?</summary>
      <div className="why__body">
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
