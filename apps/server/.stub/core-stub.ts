// TEMPORARY stand-in for the parts of core that do not exist yet. Deleted before hand-off.
import type { AirSeries, AskResponse, Household, HouseholdPlan, PlanDay, ProfileDraft, Language } from './schemas-index.ts';
export * from '../../../packages/core/src/result.ts';
export * from '../../../packages/core/src/errors.ts';
export * from './schemas-index.ts';
export * from '../../../packages/core/src/privacy/redact.ts';
export * from '../../../packages/core/src/security/sanitize.ts';
export * from '../../../packages/core/src/google/service-catalog.ts';
export * from '../../../packages/core/src/dates.ts';
export { isInsideIndia } from '../../../packages/core/src/domain/air/cities.ts';
export { resolvePlaceAlias } from '../../../packages/core/src/domain/air/place-aliases.ts';
export { typicalWinterDay } from '../../../packages/core/src/domain/air/typical-day.ts';
import { ok, type Result } from '../../../packages/core/src/result.ts';

export function clipText(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  const slice = trimmed.slice(0, Math.max(0, max - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 0 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}

export interface PlanFacts { numbers: number[]; lines: string[] }
interface Prompt { system: string; user: string; schema: object }

export function buildPlan(input: { household: Household; air: AirSeries; today: string }): Result<HouseholdPlan> {
  const range = { low: 1, mid: 2, high: 3 };
  const window = { day: 'today', start: '15:00', end: '16:00', meanPm25: 80, meanAqi: 150, category: 'moderate' } as const;
  return ok({
    today: input.today, placeName: input.household.place.name, airSource: input.air.source,
    calibration: { applied: false, factor: 1, note: 'none' },
    days: [{ day: 'today', aqi: 180, category: 'moderate', dominant: 'pm25', meanPm25: 95, headline: 'Stub', actions: [], traceIds: [] }],
    hours: [], cleanest: [window], worst: [window], decisions: [], doses: [],
    indoor: { airing: [], airingMinutes: 0, roomVolumeM3: 36, purifierStatus: 'none', neededCadrM3h: 100, bedroomPm25Without: range, bedroomPm25With: range, runOnHigh: [], sourceCuts: [], traceIds: [] },
    swaps: [], ledger: { breatheLessUgPerWeek: range, emitLessPm25GPerWeek: range, emitLessCo2KgPerWeek: range },
    grap: { applies: false, impliedStage: 0, basisAqi: 180, restrictions: [], traceIds: [] },
    sensitiveNotes: [], trace: [], disclaimer: 'Estimates; not medical advice.',
  });
}
export function planFacts(plan: HouseholdPlan, day: PlanDay): PlanFacts {
  const d = plan.days.find((x) => x.day === day) ?? plan.days[0];
  return { numbers: [d?.aqi ?? 0, d?.meanPm25 ?? 0], lines: [`${plan.placeName} ${day}: index ${d?.aqi}`] };
}
export function explainPrompt(facts: PlanFacts, language: Language, nonce: string): Prompt {
  return { system: `explain ${language} ${nonce}`, user: facts.lines.join('\n'), schema: {} };
}
export function explainOffline(facts: PlanFacts, language: Language): string[] { return [`[${language}] ${facts.lines.join(' ')}`]; }
export function isExplainFaithful(paragraphs: string[], facts: PlanFacts): boolean {
  return paragraphs.every((p) => (p.match(/\d+(?:\.\d+)?/g) ?? []).every((n) => facts.numbers.includes(Number(n))));
}
export function profilePrompt(text: string, language: Language, nonce: string): Prompt { return { system: `profile ${language} ${nonce}`, user: text, schema: {} }; }
export function readProfileOffline(text: string): ProfileDraft { return { people: [], routines: [], quotes: [], missing: [text.length > 0 ? 'place' : 'everything'] }; }
export function guardProfileDraft(draft: ProfileDraft, text: string): ProfileDraft { return { ...draft, quotes: draft.quotes.filter((q) => text.includes(q.quote)) }; }
export function classifyQuestion(question: string, _language: Language): { kind: 'refusal'; answer: string } | undefined {
  return /medicine|tablet|dose/i.test(question) ? { kind: 'refusal', answer: 'Please ask a doctor (112 in an emergency).' } : undefined;
}
interface AskPromptInput { question: string; history: { role: 'user' | 'assistant'; text: string }[]; facts: PlanFacts; language: Language; nonce: string }
export function askPrompt(i: AskPromptInput): Prompt { return { system: `ask ${i.language} ${i.nonce}`, user: `${i.question}\n${i.facts.lines.join('\n')}`, schema: {} }; }
type AskReply = Omit<AskResponse, 'provenance'>;
export function askOffline(_question: string, plan: HouseholdPlan, household: Household): AskReply {
  return { kind: 'answer', answer: `Offline answer for ${plan.placeName} (${household.people.length} people).` };
}
export function guardAskAnswer(reply: AskReply, _facts: PlanFacts, household: Household): AskReply | undefined {
  return reply.proposal === undefined || household.routines.some((r) => r.id === reply.proposal?.routineId) ? reply : undefined;
}
