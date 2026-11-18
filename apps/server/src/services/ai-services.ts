/**
 * The three GenAI jobs — read the family, explain the plan, ask about it — as thin job definitions
 * over the one pipeline in service-kit.ts.
 *
 * Responsibility: read-profile runs core's quote guard on the model's draft of the (already
 * redacted) description; explain and ask recompute the plan on the server and show the model only
 * core's `planFacts`, then core's faithfulness and answer guards decide; ask refuses diagnosis,
 * medicines, dosing and emergencies by rule first, with no forecast read or model call. Every job
 * has a labelled offline twin. Boundary: orchestration only; the web applies drafts and proposals
 * only when the user presses Apply.
 */
import {
  type AskRequest,
  type Household,
  type HouseholdPlan,
  type AskResponse,
  type ExplainRequest,
  type ExplainResponse,
  MAX_LINE_CHARS,
  type ProfileDraft,
  type ReadProfileRequest,
  type ReadProfileResponse,
  type Result,
  askOffline,
  askPrompt,
  askResponseSchema,
  buildPlan,
  classifyQuestion,
  explainOffline,
  explainPrompt,
  explainResponseSchema,
  guardAskAnswer,
  guardProfileDraft,
  isExplainFaithful,
  ok,
  planFacts,
  profileDraftSchema,
  profilePrompt,
  readProfileOffline,
  redactPii,
  sanitizeUserText,
} from '@hawa-ghadi/core';
import type { AirService } from '../air/air-service.js';
import { createProvenanceTracker } from './provenance.js';
import { type ServiceDeps, createAnswerCache, runModelJob } from './service-kit.js';

/** Output budgets: a household draft, five paragraphs (Devanagari costs ~3× English), one answer. */
const MAX_TOKENS = { profile: 4_096, explain: 4_096, ask: 2_048 } as const;
/** The schema's history turns hold up to two lines of text. */
const MAX_TURN_CHARS = MAX_LINE_CHARS * 2;

type AskReply = Omit<AskResponse, 'provenance'>;

export interface AiServices {
  readProfile(req: ReadProfileRequest, signal: AbortSignal): Promise<Result<ReadProfileResponse>>;
  explain(req: ExplainRequest, signal: AbortSignal): Promise<Result<ExplainResponse>>;
  ask(req: AskRequest, signal: AbortSignal): Promise<Result<AskResponse>>;
}

/** History as the model may see it: hidden characters stripped first, then PII redacted. */
function cleanTurn(text: string): string {
  return sanitizeUserText(redactPii(sanitizeUserText(text, MAX_TURN_CHARS)).text, MAX_TURN_CHARS);
}

/**
 * The GenAI services, each with its own answer cache.
 * @example
 * const ai = createAiServices({ genai, now: Date.now, logger }, air);
 */
export function createAiServices(deps: ServiceDeps, air: AirService): AiServices {
  const caches = {
    profile: createAnswerCache<ProfileDraft>(deps.now),
    explain: createAnswerCache<string[]>(deps.now),
    ask: createAnswerCache<AskReply>(deps.now),
  };
  // The plan recomputed from the cached cell the browser read: the engine's facts, never a client's.
  // A place outside India is refused by the air service, so no plan is built for it.
  const planFor = async (household: Household, today: string): Promise<Result<HouseholdPlan>> => {
    const series = await air.air(household.place.lat, household.place.lon);
    return series.ok ? buildPlan({ household, air: series.value, today }) : series;
  };
  return {
    async readProfile({ text, language }, signal) {
      const job = {
        name: 'read-profile',
        key: ['read-profile', language, text],
        prompt: (nonce: string) => profilePrompt(text, language, nonce),
        schema: profileDraftSchema,
        maxOutputTokens: MAX_TOKENS.profile,
        // Quotes are checked against the redacted text, which is exactly what the model saw.
        accept: (draft: ProfileDraft) => guardProfileDraft(draft, text),
        offline: () => guardProfileDraft(readProfileOffline(text), text),
      };
      const { value, provenance } = await runModelJob(deps, caches.profile, job, signal);
      return ok({ draft: value, provenance });
    },

    async explain({ household, day, today }, signal) {
      const tracker = createProvenanceTracker(deps.now);
      const planAt = deps.now();
      const planned = await planFor(household, today);
      if (!planned.ok) return planned;
      const facts = planFacts(planned.value, day);
      const language = household.language;
      tracker.rules('plan-engine', planAt);
      const job = {
        name: 'explain',
        // Efficiency: equal facts and language reuse one answer, whatever else differs.
        key: ['explain', language, JSON.stringify(facts)],
        prompt: (nonce: string) => explainPrompt(facts, language, nonce),
        schema: explainResponseSchema.pick({ paragraphs: true }),
        maxOutputTokens: MAX_TOKENS.explain,
        accept: ({ paragraphs }: { paragraphs: string[] }) =>
          isExplainFaithful(paragraphs, facts) ? paragraphs : undefined,
        offline: () => explainOffline(facts, language),
      };
      const answered = await runModelJob(deps, caches.explain, job, signal, tracker);
      return ok({ paragraphs: answered.value, provenance: answered.provenance });
    },

    async ask({ household, question, today, history }, signal) {
      const tracker = createProvenanceTracker(deps.now);
      const startedAt = deps.now();
      const language = household.language;
      // Efficiency and safety: a refusal needs neither the forecast nor a model call.
      const refusal = classifyQuestion(question, language);
      tracker.rules(refusal === undefined ? 'classify' : 'refusal', startedAt);
      if (refusal !== undefined) return ok({ ...refusal, provenance: tracker.build('offline') });
      const planned = await planFor(household, today);
      if (!planned.ok) return planned;
      const facts = planFacts(planned.value, 'today');
      const turns = history.map((turn) => ({ role: turn.role, text: cleanTurn(turn.text) }));
      const job = {
        name: 'ask',
        key: ['ask', today, JSON.stringify(household), question, JSON.stringify(turns)],
        prompt: (nonce: string) => askPrompt({ question, history: turns, facts, language, nonce }),
        schema: askResponseSchema.omit({ provenance: true }),
        maxOutputTokens: MAX_TOKENS.ask,
        accept: (reply: AskReply) => guardAskAnswer(reply, facts, household),
        offline: () => askOffline(question, planned.value, household),
      };
      const { value, provenance } = await runModelJob(deps, caches.ask, job, signal, tracker);
      return ok({ ...value, provenance });
    },
  };
}
