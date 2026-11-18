/**
 * The Ask conversation: questions about the plan, the answers, refusals and proposed changes.
 *
 * Responsibility: keep the visible history, send each question to POST /api/ai/ask with the last
 * few turns as context, and mark a proposal applied or dismissed. Boundary: no markup and no
 * household changes: a proposal only changes the plan when the family presses Apply, and the
 * page does that through `applyProposal`.
 */
import { useEffect, useRef, useState } from 'react';
import { MAX_ASK_TURNS } from '@hawa-ghadi/core/schemas';
import type { AskResponse, Household, Provenance } from '@hawa-ghadi/core/schemas';
import { askPlan } from '../api';
import type { Proposal } from './proposal';

export interface UserTurn {
  readonly id: number;
  readonly role: 'user';
  readonly text: string;
}

export interface AssistantTurn {
  readonly id: number;
  readonly role: 'assistant';
  readonly text: string;
  readonly kind: AskResponse['kind'] | 'error';
  readonly provenance: Provenance | undefined;
  readonly proposal: Proposal | undefined;
  /** Set once the family chose Apply or Dismiss. */
  readonly decision: 'applied' | 'dismissed' | undefined;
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

export interface Asker {
  readonly turns: readonly AskTurn[];
  readonly pending: boolean;
  readonly ask: (question: string) => void;
  readonly settle: (id: number, decision: 'applied' | 'dismissed') => void;
}

/**
 * The conversation state for one household.
 * @example
 * const { turns, ask } = useAsker(household, '2026-11-19');
 */
export function useAsker(household: Household, today: string): Asker {
  const [turns, setTurns] = useState<readonly AskTurn[]>([]);
  const [pending, setPending] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const nextId = useRef(0);

  useEffect(() => () => controller.current?.abort(), []);

  function ask(question: string): void {
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    // The server keeps the last few turns; the visible text is all it needs of each.
    const history = turns.slice(-MAX_ASK_TURNS).map(({ role, text }) => ({ role, text }));
    const userId = nextId.current++;
    setTurns((all) => [...all, { id: userId, role: 'user', text: question }]);
    setPending(true);
    void askPlan({ household, today, question, history }, abort.signal).then((result) => {
      if (abort.signal.aborted) return;
      const id = nextId.current++;
      const reply: AskTurn = result.ok
        ? {
            id,
            role: 'assistant',
            text: result.value.answer,
            kind: result.value.kind,
            provenance: result.value.provenance,
            proposal: result.value.proposal,
            decision: undefined,
          }
        : {
            id,
            role: 'assistant',
            text: result.error.message,
            kind: 'error',
            provenance: undefined,
            proposal: undefined,
            decision: undefined,
          };
      setTurns((all) => [...all, reply]);
      setPending(false);
    });
  }

  function settle(id: number, decision: 'applied' | 'dismissed'): void {
    setTurns((all) =>
      all.map((turn) =>
        turn.role === 'assistant' && turn.id === id ? { ...turn, decision } : turn,
      ),
    );
  }

  return { turns, pending, ask, settle };
}
