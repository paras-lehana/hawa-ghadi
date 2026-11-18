/**
 * "Explain this plan": one request per day for the plan's words in the family's language.
 *
 * Responsibility: call POST /api/ai/explain on demand (never on page load, so the free model quota
 * is spent only when a family asks), keep the latest answer for the day and household it was asked
 * for, and drop it when either changes. Boundary: no markup. The server recomputes the plan from
 * the same forecast and only lets numbers the engine produced into the paragraphs.
 */
import { useEffect, useRef, useState } from 'react';
import type { Household, PlanDay, Provenance } from '@hawa-ghadi/core/schemas';
import { explainPlan } from '../api';

export type ExplainState =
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
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  function explain(): void {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setAnswer({ key, state: { status: 'loading' } });
    void explainPlan({ household, day, today }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setAnswer({
        key,
        state: result.ok
          ? {
              status: 'ready',
              paragraphs: result.value.paragraphs,
              provenance: result.value.provenance,
            }
          : { status: 'error', message: result.error.message },
      });
    });
  }

  // An answer belongs to the day and household it was asked for; anything else starts again.
  return { state: answer?.key === key ? answer.state : IDLE, explain };
}
