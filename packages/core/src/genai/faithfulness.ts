/**
 * Faithfulness: every number a model writes must already be in the plan facts it was shown.
 *
 * Responsibility: read the figures in a text (counts, percentages, decimals, clock times, in any
 * digit script) and compare them with the figures in the facts, so a paragraph or an answer that
 * invents "40%" or "16:00" is rejected and the labelled offline twin answers instead. Boundary:
 * pure; it never edits a number, only says whether the text is grounded.
 */
import { EMERGENCY_NUMBER } from '../domain/copy.js';
import type { PlanFacts } from '../engine/facts.js';
import { foldForMatch } from '../security/normalise.js';

/** Pollutant and mask names carry digits that are labels, not figures ("PM2.5", "N95"). */
const LATIN_LABELS = String.raw`\b(?:pm ?2\.5|pm ?10|no2|so2|co2|n95|ffp2)\b`;
/**
 * The same labels as a model writes them in Hindi: पीएम 2.5, पीएम 10, एन95, एनओ2, एसओ2, सीओ2.
 * `\b` does not see Devanagari, so the digits are fenced with a lookahead instead.
 */
const DEVANAGARI_LABELS = String.raw`(?:पी ?एम ?(?:2\.5|10)|एन ?95|एनओ ?2|एसओ ?2|सीओ ?2)(?!\d)`;
const LABEL_WITH_DIGITS = new RegExp(`${LATIN_LABELS}|${DEVANAGARI_LABELS}`, 'gu');
/** Digit groups: 1,234 and the Indian 1,00,000. */
const GROUPED = /\d{1,3}(?:,\d{2,3})+(?!\d)/g;
/** A figure: whole, decimal or a clock time (07:30). */
const FIGURE = /\d+(?::\d{2})?(?:\.\d+)?/g;

/** Same value, same key: "07:30" and "7:30", "62.0" and "62". */
function canonicalFigure(figure: string): string {
  const [hours = '', minutes] = figure.split(':');
  return minutes === undefined ? String(Number(figure)) : `${Number(hours)}:${minutes}`;
}

/**
 * The figures a text states, as canonical keys, in order.
 * @example
 * statedFigures('Walk at 07:30 when PM2.5 is 1,250 µg/m³'); // ['7:30', '1250']
 */
export function statedFigures(text: string): string[] {
  const folded = foldForMatch(text)
    .replace(LABEL_WITH_DIGITS, ' ')
    .replace(GROUPED, (group) => group.replaceAll(',', ''));
  return (folded.match(FIGURE) ?? []).map(canonicalFigure);
}

/**
 * True when every figure in the texts occurs in some fact line, or is the emergency number the
 * prompts tell the model to give (a safety constant of the product, not a computed figure).
 * @example
 * figuresGrounded(['About 62 in the evening'], ['PM2.5 is 62 µg/m³ at 18:00']); // true
 * figuresGrounded(['About 40 in the evening'], ['PM2.5 is 62 µg/m³ at 18:00']); // false
 */
export function figuresGrounded(texts: readonly string[], lines: readonly string[]): boolean {
  // Efficiency: the facts are scanned once into a set; each paragraph is one linear pass.
  const allowed = new Set([...lines.flatMap(statedFigures), EMERGENCY_NUMBER]);
  return texts.every((text) => statedFigures(text).every((figure) => allowed.has(figure)));
}

/**
 * The explainer's guard: at least one paragraph, and no figure outside the facts.
 * @example
 * isExplainFaithful(['Walk at 14:00.'], { day: 'today', lines: ['Cleanest hour is 14:00.'] }); // true
 */
export function isExplainFaithful(paragraphs: readonly string[], facts: PlanFacts): boolean {
  return paragraphs.length > 0 && figuresGrounded(paragraphs, facts.lines);
}
