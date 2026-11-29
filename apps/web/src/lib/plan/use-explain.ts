/**
 * "Explain this plan": the day's plan in the family's language.
 *
 * Responsibility: call POST /api/ai/explain only when the family asks (never on page load, so the
 * free model quota is spent on purpose) and keep the answer for the day and household version it
 * was asked for. Boundary: no markup; the server recomputes the plan and lets only numbers the
 * engine produced into the paragraphs.
 */
import { useState } from 'react';
import type { ExplainResponse, Household, PlanDay, Provenance } from '@hawa-ghadi/core/schemas';
import { type ApiResult, explainPlan } from '../api';
import { useLatestRequest } from './use-latest-request';

type ExplainState =
  | { readonly status: 'idle' }
  | { readonly status: 'loading' }
  | {
      readonly status: 'ready';
      readonly paragraphs: readonly string[];
      readonly provenance: Provenance;
    }
  | { readonly status: 'error'; readonly message: string };

export interface Explainer {
  readonly state: ExplainState;
  readonly explain: () => void;
}

const IDLE: ExplainState = { status: 'idle' };

function answerState(result: ApiResult<ExplainResponse>): ExplainState {
  return result.ok
    ? { status: 'ready', paragraphs: result.value.paragraphs, provenance: result.value.provenance }
    : { status: 'error', message: result.error.message };
}

/**
 * The explainer for one day of one household.
 * @example
 * const { state, explain } = useExplainer(household, '2026-11-19', 'today', version);
 */
export function useExplainer(
  household: Household,
  today: string,
  day: PlanDay,
  version: number,
): Explainer {
  const key = `${version}:${day}`;
  const [answer, setAnswer] = useState<{ key: string; state: ExplainState } | undefined>();
  const run = useLatestRequest();

  function explain(): void {
    setAnswer({ key, state: { status: 'loading' } });
    run(
      (signal) => explainPlan({ household, day, today }, signal),
      (result) => setAnswer({ key, state: answerState(result) }),
    );
  }

  // An answer belongs to the day and household it was asked for; anything else starts again.
  return { state: answer?.key === key ? answer.state : IDLE, explain };
}
