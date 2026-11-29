/**
 * "Explain this plan": the day's plan in plain words, with who wrote it.
 *
 * Responsibility: a button that asks the explainer for the chosen day (nothing is sent until the
 * family presses it), then shows the paragraphs with the provenance badge (Gemini and its model,
 * or the labelled offline helper and why) and a note that every number comes from the plan above.
 * Boundary: the paragraphs are the server's, already checked so that no number appears that the
 * engine did not produce; a polite live region says when the work starts and when it is ready.
 */
import type { ReactElement } from 'react';
import type { Household, PlanDay } from '@hawa-ghadi/core/schemas';
import { useExplainer } from '../../../lib/plan/use-explain';
import { DAY_WORDS } from '../../../lib/plan/time';
import { LiveRegion } from '../../ui/LiveRegion';
import { ProvenanceBadge } from '../../ui/ProvenanceBadge';
import { Words } from '../../ui/Words';

/** What the live region says in each state (an error has its own alert). */
const ANNOUNCEMENTS = {
  idle: '',
  loading: 'Writing the explanation…',
  ready: 'The explanation is ready below.',
  error: '',
} as const;

export interface ExplainPanelProps {
  readonly household: Household;
  readonly today: string;
  readonly day: PlanDay;
  readonly version: number;
}

export function ExplainPanel({ household, today, day, version }: ExplainPanelProps): ReactElement {
  const { state, explain } = useExplainer(household, today, day, version);
  const loading = state.status === 'loading';
  return (
    <section className="explain card print-hide" aria-labelledby="explain-heading">
      <h2 id="explain-heading">In plain words</h2>
      <p className="muted">
        Gemini explains {DAY_WORDS[day].toLowerCase()}’s plan in your language, using only the
        numbers above. If the model is not available, a labelled offline helper writes it.
      </p>
      <button
        type="button"
        className="button button--cta"
        aria-disabled={loading}
        onClick={loading ? undefined : explain}
      >
        {loading ? 'Explaining…' : 'Explain this plan'}
      </button>
      <LiveRegion message={ANNOUNCEMENTS[state.status]} />
      {state.status === 'error' ? (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      ) : null}
      {state.status === 'ready' ? (
        <div className="explain__answer">
          <ProvenanceBadge provenance={state.provenance} />
          {state.paragraphs.map((paragraph) => (
            <p key={paragraph}>
              <Words text={paragraph} />
            </p>
          ))}
        </div>
      ) : null}
    </section>
  );
}
