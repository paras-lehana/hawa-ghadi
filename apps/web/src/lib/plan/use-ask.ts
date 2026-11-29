/**
 * The Ask conversation: questions about the plan, the answers, refusals and proposed changes.
 *
 * Responsibility: keep the visible history, send each question to POST /api/ai/ask with the last
 * few turns as context, and record whether a proposal was applied or dismissed. Boundary: no
 * markup and no household changes; Apply goes through the page's `applyProposal`.
 */
import { useRef, useState } from 'react';
import { MAX_ASK_TURNS } from '@hawa-ghadi/core/schemas';
import type { AskResponse, Household, Provenance } from '@hawa-ghadi/core/schemas';
import { type ApiResult, askPlan } from '../api';
import type { Proposal, ProposalDecision } from './proposal';
import { useLatestRequest } from './use-latest-request';

interface UserTurn {
  readonly id: number;
  readonly role: 'user';
  readonly text: string;
}

/** What a reply is: an answer, a refusal, a proposed change, or an error. */
export type ReplyKind = AskResponse['kind'] | 'error';

interface AssistantTurn {
  readonly id: number;
  readonly role: 'assistant';
  readonly text: string;
  readonly kind: ReplyKind;
  readonly provenance: Provenance | undefined;
  readonly proposal: Proposal | undefined;
  /** Set once the family chose Apply or Dismiss. */
  readonly decision: ProposalDecision | undefined;
}

/** One line of the conversation as it is shown. */
export type AskTurn = UserTurn | AssistantTurn;

/** A question with the answer it got (none yet while the request is out). */
export interface Exchange {
  readonly question: UserTurn;
  readonly reply: AssistantTurn | undefined;
}

/**
 * The turns grouped into question and answer pairs, in the order they happened.
 * @example
 * exchanges(turns).at(-1)?.question.text; // the latest question
 */
export function exchanges(turns: readonly AskTurn[]): readonly Exchange[] {
  const pairs: { question: UserTurn; reply: AssistantTurn | undefined }[] = [];
  for (const turn of turns) {
    if (turn.role === 'user') pairs.push({ question: turn, reply: undefined });
    else {
      const last = pairs.at(-1);
      if (last !== undefined && last.reply === undefined) last.reply = turn;
    }
  }
  return pairs;
}

/** The assistant's turn for the server's answer, or for the error that came back instead. */
function replyTurn(id: number, result: ApiResult<AskResponse>): AssistantTurn {
  if (!result.ok) {
    return {
      id,
      role: 'assistant',
      text: result.error.message,
      kind: 'error',
      provenance: undefined,
      proposal: undefined,
      decision: undefined,
    };
  }
  const { answer, kind, provenance, proposal } = result.value;
  return { id, role: 'assistant', text: answer, kind, provenance, proposal, decision: undefined };
}

export interface Asker {
  readonly turns: readonly AskTurn[];
  readonly pending: boolean;
  readonly ask: (question: string) => void;
  readonly settle: (id: number, decision: ProposalDecision) => void;
}

/**
 * The conversation state for one household.
 * @example
 * const { turns, ask } = useAsker(household, '2026-11-19');
 */
export function useAsker(household: Household, today: string): Asker {
  const [turns, setTurns] = useState<readonly AskTurn[]>([]);
  const [pending, setPending] = useState(false);
  const nextId = useRef(0);
  const run = useLatestRequest();

  function ask(question: string): void {
    // The server keeps the last few turns; the visible text is all it needs of each.
    const history = turns.slice(-MAX_ASK_TURNS).map(({ role, text }) => ({ role, text }));
    const questionId = nextId.current++;
    setTurns((all) => [...all, { id: questionId, role: 'user', text: question }]);
    setPending(true);
    run(
      (signal) => askPlan({ household, today, question, history }, signal),
      (result) => {
        const reply = replyTurn(nextId.current++, result);
        setTurns((all) => [...all, reply]);
        setPending(false);
      },
    );
  }

  function settle(id: number, decision: ProposalDecision): void {
    setTurns((all) =>
      all.map((turn) =>
        turn.role === 'assistant' && turn.id === id ? { ...turn, decision } : turn,
      ),
    );
  }

  return { turns, pending, ask, settle };
}
