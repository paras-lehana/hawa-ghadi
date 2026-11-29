/**
 * Offline explainer: the labelled deterministic twin of "Explain this plan".
 *
 * Responsibility: pack the facts' topic sections into at most five short paragraphs (the day's
 * air, the windows, the outings, the home, GRAP and the week), so the twin says nothing the facts
 * do not, number for number. In Hindi each paragraph opens with a Hindi lead-in and keeps the
 * engine's English sentences, the only source of the numbers. Boundary: pure.
 */
import { DAY_WORD_BY_LANGUAGE, DISCLAIMER } from '../domain/copy.js';
import type { FactSections, PlanFacts } from '../engine/facts.js';
import { clipText } from '../format.js';
import type { Language, PlanDay } from '../schemas/common.js';
import { MAX_EXPLAIN_PARAGRAPHS, MAX_LINE_CHARS } from '../schemas/limits.js';

const MAX_ACTIONS = 3;
const MAX_OUTINGS = 3;

interface Paragraph {
  readonly pick: (sections: FactSections) => readonly string[];
  /** Hindi lead-in; the first paragraph has none of its own and opens with the day's ("आज की हवा:"). */
  readonly lead?: string;
}

const PARAGRAPHS: readonly Paragraph[] = [
  { pick: (s) => [...s.headline, ...s.actions.slice(0, MAX_ACTIONS), ...s.aqi] },
  { pick: (s) => s.windows, lead: 'सबसे साफ़ और सबसे खराब समय:' },
  { pick: (s) => s.outings.slice(0, MAX_OUTINGS), lead: 'आपके आने-जाने के लिए:' },
  { pick: (s) => s.home, lead: 'घर के अंदर:' },
  { pick: (s) => s.week, lead: 'सावधानी और पूरे हफ्ते का असर:' },
];

const dayLead = (day: PlanDay): string => `${DAY_WORD_BY_LANGUAGE.hi[day]} की हवा:`;

/** Sentences joined while they fit one paragraph; the first is always kept (clipped if it must be). */
function pack(lines: readonly string[]): string {
  const kept: string[] = [];
  for (const line of lines) {
    if (kept.length > 0 && [...kept, line].join(' ').length > MAX_LINE_CHARS) break;
    kept.push(line);
  }
  return clipText(kept.join(' '), MAX_LINE_CHARS);
}

/**
 * Paragraphs built from the plan facts alone, in English or Hindi.
 * @example
 * explainOffline(planFacts(plan, 'today'), 'hi')[0]; // 'आज की हवा: Today: poor air. AQI estimate 215 …'
 */
export function explainOffline(facts: PlanFacts, language: Language): string[] {
  const paragraphs = PARAGRAPHS.map(({ pick, lead = dayLead(facts.day) }) => {
    const lines = pick(facts.sections);
    return lines.length === 0 ? '' : pack(language === 'hi' ? [lead, ...lines] : lines);
  }).filter((paragraph) => paragraph !== '');
  // Facts with no section filled still get their sentences, as one paragraph, never an empty answer.
  const fallback = facts.lines.length > 0 ? [pack(facts.lines)] : [DISCLAIMER];
  return (paragraphs.length > 0 ? paragraphs : fallback).slice(0, MAX_EXPLAIN_PARAGRAPHS);
}
