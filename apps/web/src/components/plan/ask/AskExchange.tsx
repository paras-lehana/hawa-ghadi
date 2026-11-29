/**
 * One question and its answer in the Ask conversation.
 *
 * Responsibility: show what was asked and what came back with its kind in words (an answer, a
 * refusal that points to a doctor or 112, a suggested change, or an error), the provenance badge
 * (Gemini or the labelled offline helper) and, for a proposal, the Apply controls. A refusal is
 * styled as one and says so in text. Boundary: draws one `Exchange`; the family decides on a proposal.
 */
import type { ReactElement } from 'react';
import type { Exchange } from '../../../lib/plan/use-ask';
import type { Proposal } from '../../../lib/plan/proposal';
import { ProvenanceBadge } from '../../ui/ProvenanceBadge';
import { Words } from '../../ui/Words';
import { ProposalCard } from './ProposalCard';

export interface AskExchangeProps {
  readonly exchange: Exchange;
  readonly onApply: (proposal: Proposal) => string | undefined;
  readonly onSettle: (id: number, decision: 'applied' | 'dismissed') => void;
}

/** The kind of reply in words, so a refusal is never only a colour. */
const KIND_LABELS = {
  answer: 'Answer',
  refusal: 'I can’t help with that here',
  proposal: 'A change to consider',
  error: 'Something went wrong',
} as const;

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
