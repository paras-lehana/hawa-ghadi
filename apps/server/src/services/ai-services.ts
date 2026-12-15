/**
 * The three GenAI jobs (read the family, explain the plan, ask about it) as job definitions over the
 * one pipeline in service-kit.ts.
 *
 * Responsibility: read-profile checks the model's quotes against the (already redacted) words;
 * explain and ask rebuild the plan on the server and show the model only core's `planFacts`, then
 * core's guards decide; ask refuses diagnosis, medicines, dosing and emergencies by rule before any
 * forecast read or model call. Boundary: orchestration only; the web applies drafts and proposals
 * only when the user presses Apply.
 */
import {
  askOffline,
  askPrompt,
  type AskReply,
  type AskRequest,
  type AskResponse,
  askResponseSchema,
  buildPlan,
  classifyQuestion,
  explainOffline,
  explainPrompt,
  type ExplainRequest,
  type ExplainResponse,
  explainResponseSchema,
  guardAskAnswer,
  guardProfileDraft,
  type Household,
  type HouseholdPlan,
  isExplainFaithful,
  MAX_LINE_CHARS,
  ok,
  type PlanDay,
  planFacts,
  type PlanFacts,
  type ProfileDraft,
  profileDraftSchema,
  profilePrompt,
  readProfileOffline,
  type ReadProfileRequest,
  type ReadProfileResponse,
  redactPii,
  SAFETY_RULE_STEP,
  type Result,
  sanitizeUserText,
} from '@hawa-ghadi/core';
import type { AirService } from '../air/air-service.js';
import { createProvenanceTracker } from './provenance.js';
import { type JobDeps, createAnswerCache, runModelJob } from './service-kit.js';

/** Output budgets: a household draft, five paragraphs (Devanagari costs ~3× English), one answer. */
const MAX_TOKENS = { profile: 4_096, explain: 4_096, ask: 2_048 } as const;
/** The schema's history turns hold up to two lines of text. */
const MAX_TURN_CHARS = MAX_LINE_CHARS * 2;

export interface AiServices {
  readProfile(req: ReadProfileRequest, signal: AbortSignal): Promise<Result<ReadProfileResponse>>;
  explain(req: ExplainRequest, signal: AbortSignal): Promise<Result<ExplainResponse>>;
  ask(req: AskRequest, signal: AbortSignal): Promise<Result<AskResponse>>;
}

/** The plan a job is grounded on, and the only facts from it the model may see. */
interface Grounding {
  readonly plan: HouseholdPlan;
  readonly facts: PlanFacts;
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
export function createAiServices(deps: JobDeps, air: AirService): AiServices {
  const caches = {
    profile: createAnswerCache<ProfileDraft>(deps.now),
    explain: createAnswerCache<string[]>(deps.now),
    ask: createAnswerCache<AskReply>(deps.now),
  };
  // The plan rebuilt from the cached cell the browser read: the engine's facts, never a client's.
  // A place outside India is refused by the air service, so no plan is built for it.
  const groundingFor = async (
    household: Household,
    today: string,
    day: PlanDay,
  ): Promise<Result<Grounding>> => {
    const series = await air.air(household.place.lat, household.place.lon);
    if (!series.ok) return series;
    const planned = buildPlan({ household, air: series.value, today });
    return planned.ok ? ok({ plan: planned.value, facts: planFacts(planned.value, day) }) : planned;
  };
  return {
    async readProfile({ text, language }, signal) {
      const tracker = createProvenanceTracker(deps.now);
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
      const { value, provenance } = await runModelJob(deps, caches.profile, job, signal, tracker);
      return ok({ draft: value, provenance });
    },

    async explain({ household, day, today }, signal) {
      const language = household.language;
      const tracker = createProvenanceTracker(deps.now);
      const planAt = deps.now();
      const grounded = await groundingFor(household, today, day);
      if (!grounded.ok) return grounded;
      tracker.rules('plan-engine', planAt);
      const { facts } = grounded.value;
      const job = {
        name: 'explain',
        // Equal facts and language reuse one answer, whatever else differs.
        key: ['explain', language, JSON.stringify(facts)],
        prompt: (nonce: string) => explainPrompt(facts, language, nonce),
        schema: explainResponseSchema.pick({ paragraphs: true }),
        maxOutputTokens: MAX_TOKENS.explain,
        accept: ({ paragraphs }: { paragraphs: string[] }) =>
          isExplainFaithful(paragraphs, facts) ? paragraphs : undefined,
        offline: () => explainOffline(facts, language),
      };
      const { value, provenance } = await runModelJob(deps, caches.explain, job, signal, tracker);
      return ok({ paragraphs: value, provenance });
    },

    async ask({ household, question, today, history }, signal) {
      const language = household.language;
      const tracker = createProvenanceTracker(deps.now);
      const classifyAt = deps.now();
      // A refusal needs neither the forecast nor a model call.
      const refusal = classifyQuestion(question, language);
      tracker.rules(refusal === undefined ? 'classify' : SAFETY_RULE_STEP, classifyAt);
      if (refusal !== undefined) return ok({ ...refusal, provenance: tracker.build('offline') });
      // Unlike explain, ask times its rule check, not the plan: the plan counts in the total latency.
      const grounded = await groundingFor(household, today, 'today');
      if (!grounded.ok) return grounded;
      const { plan, facts } = grounded.value;
      const turns = history.map((turn) => ({ role: turn.role, text: cleanTurn(turn.text) }));
      const job = {
        name: 'ask',
        key: ['ask', today, JSON.stringify(household), question, JSON.stringify(turns)],
        prompt: (nonce: string) => askPrompt({ question, history: turns, facts, language, nonce }),
        schema: askResponseSchema.omit({ provenance: true }),
        maxOutputTokens: MAX_TOKENS.ask,
        accept: (reply: AskReply) => guardAskAnswer(reply, facts, household),
        offline: () => askOffline(question, plan, household),
      };
      const { value, provenance } = await runModelJob(deps, caches.ask, job, signal, tracker);
      return ok({ ...value, provenance });
    },
  };
}
