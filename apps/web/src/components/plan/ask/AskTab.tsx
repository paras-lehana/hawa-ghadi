/**
 * The Ask tab: questions about the plan, in English, Hindi or Hinglish.
 *
 * Responsibility: a question box (with a few example questions), the conversation newest first, and
 * the hand-off of a proposal's Apply to the plan page. Medical questions are refused and pointed to
 * a doctor, emergencies to 112; every number in an answer comes from the plan. Boundary: no
 * answering here; `useAsker` calls the server, which grounds and guards the answer.
 */
import { type FormEvent, type ReactElement, useRef, useState } from 'react';
import { EMERGENCY_NUMBER } from '@hawa-ghadi/core/domain';
import type { Household } from '@hawa-ghadi/core/schemas';
import { MAX_QUESTION_CHARS } from '@hawa-ghadi/core/schemas';
import type { Proposal } from '../../../lib/plan/proposal';
import { exchanges, useAsker } from '../../../lib/plan/use-ask';
import { LiveRegion } from '../../ui/LiveRegion';
import { AskExchange } from './AskExchange';

export interface AskTabProps {
  readonly household: Household;
  readonly today: string;
  readonly onApply: (proposal: Proposal) => string | undefined;
}

export const EMPTY_QUESTION_MESSAGE = 'Type a question first.';

/** Starting points: a safety question, a timing question and a change the family can apply. */
const EXAMPLES = [
  'Is it safe to go for a walk at 6 pm?',
  'When should we open the windows today?',
  'Move the walk to 3 pm',
] as const;

export function AskTab({ household, today, onApply }: AskTabProps): ReactElement {
  const { turns, pending, ask, settle } = useAsker(household, today);
  const [question, setQuestion] = useState('');
  const [problem, setProblem] = useState<string | undefined>();
  const box = useRef<HTMLTextAreaElement>(null);
  const latest = turns.at(-1);
  const spoken = pending
    ? 'Looking at your plan…'
    : latest?.role === 'assistant'
      ? latest.text
      : '';

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (pending) return;
    const text = question.trim();
    if (text === '') {
      setProblem(EMPTY_QUESTION_MESSAGE);
      box.current?.focus();
      return;
    }
    setProblem(undefined);
    ask(text);
    setQuestion('');
  }

  return (
    <div className="ask">
      <h2>Ask about your plan</h2>
      <p className="lede">
        Answers use only the numbers in your plan. For symptoms or medicines, see a doctor; in an
        emergency, call {EMERGENCY_NUMBER}.
      </p>
      <form onSubmit={submit} noValidate className="ask__form">
        <label className="field__label" htmlFor="ask-question">
          Your question
        </label>
        <textarea
          id="ask-question"
          ref={box}
          rows={3}
          maxLength={MAX_QUESTION_CHARS}
          value={question}
          aria-invalid={problem === undefined ? undefined : true}
          aria-describedby={problem === undefined ? undefined : 'ask-error'}
          onChange={(event) => setQuestion(event.target.value)}
        />
        {problem === undefined ? null : (
          <p id="ask-error" className="field__error" role="alert">
            {problem}
          </p>
        )}
        <div className="chips" role="group" aria-label="Example questions">
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="button"
              onClick={() => setQuestion(example)}
            >
              {example}
            </button>
          ))}
        </div>
        <button type="submit" className="button button--cta" aria-disabled={pending}>
          {pending ? 'Asking…' : 'Ask'}
        </button>
      </form>
      <LiveRegion message={spoken} />
      {turns.length === 0 ? null : (
        <ol className="plain-list ask__list" role="list" aria-label="Conversation, newest first">
          {[...exchanges(turns)].reverse().map((exchange) => (
            <AskExchange
              key={exchange.question.id}
              exchange={exchange}
              onApply={onApply}
              onSettle={settle}
            />
          ))}
        </ol>
      )}
    </div>
  );
}
