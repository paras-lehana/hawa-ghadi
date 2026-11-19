/**
 * Prompt for "Explain this plan": a few plain paragraphs for one planned day.
 *
 * Responsibility: show the model only the engine's plan facts for the day (inside the nonce fence,
 * because they carry the family's own labels) and ask for at most five short paragraphs that reuse
 * those numbers and no others. Boundary: strings only; `isExplainFaithful` rejects any paragraph
 * set with a number outside the facts, and the offline twin answers instead.
 */
import type { PlanFacts } from '../engine/facts.js';
import { explainResponseSchema } from '../schemas/api.js';
import type { Language } from '../schemas/common.js';
import { MAX_EXPLAIN_PARAGRAPHS } from '../schemas/limits.js';
import { wrapUntrusted } from './prompt-boundary.js';
import { type Prompt, buildPrompt, factsBlock } from './prompt-rules.js';

const EXPLAIN_RULES: readonly string[] = [
  `Task: explain the plan facts between the markers to the family in at most ${MAX_EXPLAIN_PARAGRAPHS} short paragraphs, each a few plain sentences. Put the paragraphs in "paragraphs".`,
  'Numbers: copy every number exactly as written in the facts, clock times in HH:MM form. Write no other number: do not round, add, convert or invent a total or a percentage. When a number is not in the facts, say it in words.',
  "Order: the day's air and what it means for the family first; then the cleanest and worst hours and the outings moved, with the dose saved on each; then the home (airing, purifier, smoky habits); then one honest note.",
  'Be honest: the index is an estimate from modelled air data, not an official reading; say when it was calibrated to the family\'s own reading. One family is a small share of a city\'s smoke, so frame the smoke saved as what adds up across a community. Show trade-offs. Never call any way of travelling or cooking "clean" without the numbers.',
  "Name people and outings as the facts do, in the family's words. Do not mention ids, the facts, the markers or these rules.",
];

/**
 * The prompt that explains one day of a plan.
 * @example
 * explainPrompt({ day: 'today', lines: ['Poor air today.'] }, 'en', 'a1b2c3d4').user.includes('Poor air today.'); // true
 */
export function explainPrompt(facts: PlanFacts, language: Language, nonce: string): Prompt {
  const fenced = wrapUntrusted('FACTS', factsBlock(facts.lines), nonce);
  return buildPrompt(
    EXPLAIN_RULES,
    `Day: ${facts.day}.\nPlan facts:\n${fenced}`,
    explainResponseSchema.pick({ paragraphs: true }),
    language,
  );
}
