/**
 * A proposed change to one outing, with Apply and Not now. Nothing changes until Apply; when the
 * change cannot be applied (the outing is gone, it would run past midnight) the reason shows here.
 */
import { type ReactElement, useState } from 'react';
import type { ApplyProposal, Proposal, ProposalDecision } from '../../../lib/plan/proposal';

export interface ProposalCardProps {
  readonly proposal: Proposal;
  readonly decision: ProposalDecision | undefined;
  readonly onApply: ApplyProposal;
  readonly onSettle: (decision: ProposalDecision) => void;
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
