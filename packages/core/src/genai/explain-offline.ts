/**
 * Offline explainer: the labelled deterministic twin of "Explain this plan".
 *
 * Responsibility: group the engine's own fact sentences into at most five short paragraphs (the
 * day's air, the windows, the outings, the home, the safety note and the week), so the twin can
 * say nothing the facts do not, number for number. In Hindi each paragraph opens with a Hindi
 * lead-in and then carries the fact sentences as the engine wrote them (English), because the
 * engine's sentences are the only source of the numbers. Boundary: pure; selection is by the
 * facts' own wording in engine/plan-facts.ts, and a line that matches no group is left out.
 */
import type { PlanFacts } from '../engine/facts.js';
import { DISCLAIMER } from '../domain/copy.js';
import { clipText } from '../format.js';
import type { Language, PlanDay } from '../schemas/common.js';
import { MAX_EXPLAIN_PARAGRAPHS, MAX_LINE_CHARS } from '../schemas/limits.js';

interface Group {
  readonly pick: (lines: readonly string[]) => string[];
  /** Hindi lead-in for the paragraph (the day's own lead replaces the first group's). */
  readonly lead: string;
}

const AQI_LINE = /^AQI estimate on /;
const OUTING_ID = / Outing [^\s:]+: /;
const MAX_ACTIONS = 3;
const MAX_OUTINGS = 3;
const matching =
  (pattern: RegExp) =>
  (lines: readonly string[]): string[] =>
    lines.filter((line) => pattern.test(line));

/** The day's headline, its first actions and the AQI line, in the order the engine wrote them. */
function airLines(lines: readonly string[]): string[] {
  const at = lines.findIndex((line) => AQI_LINE.test(line));
  const actions = at > 1 ? lines.slice(1, Math.min(at, 1 + MAX_ACTIONS)) : [];
  return [...lines.slice(0, 1), ...actions, ...(at > 0 ? [lines[at] ?? ''] : [])].filter(
    (line) => line !== '',
  );
}

const GROUPS: readonly Group[] = [
  { pick: airLines, lead: '' },
  { pick: matching(/^(?:Cleanest|Worst) window /), lead: 'सबसे साफ़ और सबसे खराब समय:' },
  {
    // The engine's outing id ("Outing r1:") is for the model and the trace, not for a family to read.
    pick: (lines) =>
      matching(OUTING_ID)(lines)
        .slice(0, MAX_OUTINGS)
        .map((line) => line.replace(OUTING_ID, ' Plan: ')),
    lead: 'आपके आने-जाने के लिए:',
  },
  { pick: matching(/^(?:Bedroom PM2\.5|Air each room|Run the purifier)/), lead: 'घर के अंदर:' },
  { pick: matching(/^(?:GRAP |Whole plan per week)/), lead: 'सावधानी और पूरे हफ्ते का असर:' },
];

/** What a Hindi reader sees before the day's facts. */
const DAY_LEAD: Readonly<Record<PlanDay, string>> = { today: 'आज की हवा:', tomorrow: 'कल की हवा:' };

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
 * explainOffline({ day: 'today', lines: ['Poor air today.', 'AQI estimate on today: 245 (poor).'] }, 'en'); // ['Poor air today. AQI estimate on today: 245 (poor).']
 */
export function explainOffline(facts: PlanFacts, language: Language): string[] {
  const paragraphs = GROUPS.map((group, index) => {
    const lines = group.pick(facts.lines);
    const lead = index === 0 ? DAY_LEAD[facts.day] : group.lead;
    return lines.length === 0 ? '' : pack(language === 'hi' ? [lead, ...lines] : lines);
  }).filter((paragraph) => paragraph !== '');
  // A day with no recognisable lines still gets its facts, as one paragraph, never an empty answer.
  const fallback = facts.lines.length > 0 ? [pack(facts.lines)] : [DISCLAIMER];
  return (paragraphs.length > 0 ? paragraphs : fallback).slice(0, MAX_EXPLAIN_PARAGRAPHS);
}
