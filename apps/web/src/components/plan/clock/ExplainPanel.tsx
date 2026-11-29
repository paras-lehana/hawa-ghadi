/**
 * "Explain this plan": a button that asks for the chosen day's plan in plain words (nothing is sent
 * until the family presses it), then the paragraphs with who wrote them (Gemini, or the labelled
 * offline helper). A polite live region says when the work starts and when it is ready.
 */
import type { ReactElement } from 'react';
import type { PlanDay } from '@hawa-ghadi/core/schemas';
import { DAY_WORDS } from '../../../lib/plan/time';
import { useExplainer } from '../../../lib/plan/use-explain';
import { LiveRegion } from '../../ui/LiveRegion';
import { ProvenanceBadge } from '../../ui/ProvenanceBadge';
import { Words } from '../../ui/Words';
import { usePlanContext } from '../plan-context';

/** What the live region says in each state (an error has its own alert). */
const ANNOUNCEMENTS = {
  idle: '',
  loading: 'Writing the explanation…',
  ready: 'The explanation is ready below.',
  error: '',
} as const;

export interface ExplainPanelProps {
  readonly day: PlanDay;
}

export function ExplainPanel({ day }: ExplainPanelProps): ReactElement {
  const { household, today, version } = usePlanContext();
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
