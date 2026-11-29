/**
 * Prompt for Ask: answer one question about today's plan, or propose one change.
 *
 * Responsibility: ground the model in the plan facts, keep the question and the earlier turns
 * inside nonce fences (they are user text), and describe the three reply kinds: an answer from the
 * facts, a refusal for health questions, and a proposal that moves one outing's start or mode.
 * Boundary: strings only; code refuses health questions before any model call, `guardAskAnswer`
 * validates every reply, and a proposal changes nothing until the user presses Apply.
 */
import type { PlanFacts } from '../engine/facts.js';
import { askResponseSchema, type AskRequest } from '../schemas/api.js';
import type { Language } from '../schemas/common.js';
import { wrapUntrusted } from './prompt-boundary.js';
import { type Prompt, buildPrompt, factsBlock } from './prompt-rules.js';

const ASK_RULES: readonly string[] = [
  'Task: answer the family\'s question using only the plan facts between the FACTS markers. Keep it to a few plain sentences in "answer", with kind "answer".',
  "Numbers: copy every number exactly as written in the facts, clock times in HH:MM form, and write no other number. If the facts do not cover the question, say today's plan does not say, and point to the screen that would.",
  'Health: never diagnose, name a medicine or give a dose; for symptoms say to see a doctor, and in an emergency to call 112. Use kind "refusal" for such a question.',
  'Change: when the family asks to move or change one outing, use kind "proposal" and fill "proposal": "routineId" is the id written after "Outing" in the facts, "start" is a new HH:MM and "mode" a travel mode, one or both, and "summary" is one line. Say it applies only when they press Apply. Never claim a change was made.',
  'Never call any way of travelling or cooking "clean" without the numbers. Estimates are not official readings.',
];

/** The pieces of one Ask call; one object because the prompt needs five of them. */
export interface AskPromptInput {
  readonly question: string;
  readonly history: AskRequest['history'];
  readonly facts: PlanFacts;
  readonly language: Language;
  readonly nonce: string;
}

/** A turn's text on one line: its line breaks become single spaces. */
function oneLine(text: string): string {
  return text
    .split('\n')
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' ');
}

/**
 * The prompt that answers a question about the plan.
 * @example
 * askPrompt({ question: 'Best time to walk?', history: [], facts: { day: 'today', lines: ['Cleanest window 14:00 to 16:00.'] }, language: 'en', nonce: 'a1b2c3d4' }).user.includes('QUESTION_a1b2c3d4'); // true
 */
export function askPrompt({ question, history, facts, language, nonce }: AskPromptInput): Prompt {
  // "Q:" and "A:" rather than role names: the fence strips lines that look like role headers.
  // Each turn is one line, so text typed into a turn cannot start a forged "A:" line of its own.
  const turns = history
    .map((turn) => `${turn.role === 'user' ? 'Q' : 'A'}: ${oneLine(turn.text)}`)
    .join('\n');
  const user = [
    `Plan facts for ${facts.day}:`,
    wrapUntrusted('FACTS', factsBlock(facts.lines), nonce),
    ...(turns === '' ? [] : ['Earlier turns:', wrapUntrusted('HISTORY', turns, nonce)]),
    'Question:',
    wrapUntrusted('QUESTION', question, nonce),
  ].join('\n');
  return buildPrompt(ASK_RULES, user, askResponseSchema.omit({ provenance: true }), language);
}
