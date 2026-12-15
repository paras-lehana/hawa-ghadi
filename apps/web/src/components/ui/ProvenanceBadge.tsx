/**
 * Who wrote an AI-backed answer: Gemini (which model and how fast, or a saved answer), the safety
 * rule that keeps medical questions away from the model, or the labelled offline helper and why. The family reader, the explainer and Ask all show this badge.
 */
import type { ReactElement } from 'react';
import {
  CACHE_ENGINE,
  type OfflineReason,
  type Provenance,
  SAFETY_RULE_STEP,
} from '@hawa-ghadi/core/schemas';
import { formatSeconds } from '../../lib/format';

/** Why the offline twin answered, in the family's words. */
const OFFLINE_REASON_WORDS: Readonly<Record<OfflineReason, string>> = {
  daily_quota: 'today’s free AI limit is used up',
  upstream_error: 'the AI model did not answer',
  not_configured: 'no AI model is set up here',
};

/** A question the safety rules answer on purpose (medicines, diagnosis, emergencies). */
const SAFETY_RULE_WORDS = 'Safety rule · never sent to the AI';

/** A decorative mark for each kind of writer; the words beside it say the same. */
const PROVENANCE_MARKS: Readonly<Record<Provenance['mode'], string>> = {
  gemini: '✦',
  offline: '◇',
};

export interface ProvenanceBadgeProps {
  readonly provenance: Provenance;
}

/**
 * The badge's words.
 * @example
 * provenanceWords({ mode: 'offline', reason: 'daily_quota', models: [], latencyMs: 4, steps: [] });
 * // 'Offline helper (today’s free AI limit is used up)'
 */
export function provenanceWords(provenance: Provenance): string {
  if (provenance.mode === 'offline') {
    // A medicine, diagnosis or emergency question never reaches a model: the rule answered it.
    if (provenance.steps.some((step) => step.name === SAFETY_RULE_STEP)) return SAFETY_RULE_WORDS;
    const reason =
      provenance.reason === undefined ? '' : ` (${OFFLINE_REASON_WORDS[provenance.reason]})`;
    return `Offline helper${reason}`;
  }
  const saved = provenance.steps.some((step) => step.engine === CACHE_ENGINE);
  const model = provenance.models[0] ?? 'Gemini';
  return saved
    ? `Gemini · ${model} · saved answer`
    : `Gemini · ${model} · ${formatSeconds(provenance.latencyMs)}`;
}

export function ProvenanceBadge({ provenance }: ProvenanceBadgeProps): ReactElement {
  return (
    <p className={`badge badge--${provenance.mode}`}>
      <span aria-hidden="true">{PROVENANCE_MARKS[provenance.mode]}</span>{' '}
      {provenanceWords(provenance)}
    </p>
  );
}
