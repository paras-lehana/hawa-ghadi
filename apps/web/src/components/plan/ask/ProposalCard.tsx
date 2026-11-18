/**
 * A proposed change to one outing, applied only when the family presses Apply.
 *
 * Responsibility: show the one-line summary of the change (a new start time or travel mode for one
 * outing) with Apply and Not now; Apply re-plans the household and returns to the Air clock. When
 * the change cannot be applied (the outing is gone, it would run past midnight) the reason shows
 * here and nothing changes. Boundary: the change itself is `applyProposal`'s; this only asks.
 */
import { type ReactElement, useState } from 'react';
import type { Proposal } from '../../../lib/plan/proposal';

export interface ProposalCardProps {
  readonly proposal: Proposal;
  readonly decision: 'applied' | 'dismissed' | undefined;
  /** Applies the change; returns a message only when it could not be applied. */
  readonly onApply: (proposal: Proposal) => string | undefined;
  readonly onSettle: (decision: 'applied' | 'dismissed') => void;
}

export function ProposalCard({
  proposal,
  decision,
  onApply,
  onSettle,
}: ProposalCardProps): ReactElement {
  const [problem, setProblem] = useState<string | undefined>();
  if (decision !== undefined) {
    return (
      <p className="muted proposal__done">
        {decision === 'applied' ? 'Applied: your plan was recalculated.' : 'Not applied.'}
      </p>
    );
  }
  function apply(): void {
    const message = onApply(proposal);
    if (message === undefined) onSettle('applied');
    else setProblem(message);
  }
  return (
    <div className="proposal notice">
      <p>
        <strong>Suggested change:</strong> {proposal.summary}
      </p>
      <p className="muted">Nothing changes until you press Apply.</p>
      <div className="actions">
        <button type="button" className="button button--cta" onClick={apply}>
          Apply this change
        </button>
        <button type="button" className="button" onClick={() => onSettle('dismissed')}>
          Not now
        </button>
      </div>
      {problem === undefined ? null : (
        <p className="field__error" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
