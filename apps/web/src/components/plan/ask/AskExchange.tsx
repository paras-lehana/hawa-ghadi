/**
 * One question and its reply in the Ask conversation: the kind of reply in words (so a refusal is
 * never only a colour), who wrote it, and for a proposal the controls to apply it.
 */
import type { ReactElement } from 'react';
import type { ApplyProposal, ProposalDecision } from '../../../lib/plan/proposal';
import type { Exchange, ReplyKind } from '../../../lib/plan/use-ask';
import { ProvenanceBadge } from '../../ui/ProvenanceBadge';
import { Words } from '../../ui/Words';
import { ProposalCard } from './ProposalCard';

export interface AskExchangeProps {
  readonly exchange: Exchange;
  readonly onApply: ApplyProposal;
  readonly onSettle: (id: number, decision: ProposalDecision) => void;
}

const KIND_LABELS: Readonly<Record<ReplyKind, string>> = {
  answer: 'Answer',
  refusal: 'I can’t help with that here',
  proposal: 'A change to consider',
  error: 'Something went wrong',
};

export function AskExchange({ exchange, onApply, onSettle }: AskExchangeProps): ReactElement {
  const { question, reply } = exchange;
  return (
    <li className="ask__exchange">
      <p className="ask__question">
        <span className="visually-hidden">You asked: </span>
        <Words text={question.text} />
      </p>
      {reply === undefined ? (
        <p className="muted">Looking at your plan…</p>
      ) : (
        <div className={`ask__answer ask__answer--${reply.kind}`}>
          <p className="ask__kind">{KIND_LABELS[reply.kind]}</p>
          <p>
            <Words text={reply.text} />
          </p>
          {reply.provenance === undefined ? null : (
            <ProvenanceBadge provenance={reply.provenance} />
          )}
          {reply.proposal === undefined ? null : (
            <ProposalCard
              proposal={reply.proposal}
              decision={reply.decision}
              onApply={onApply}
              onSettle={(decision) => onSettle(reply.id, decision)}
            />
          )}
        </div>
      )}
    </li>
  );
}
