/**
 * LLM gateway settings and the outbound allow-list (the SSRF guard for prompts).
 *
 * Responsibility: turn the LLM_* variables into gateway settings, accepted only when the URL is
 * one of two known origins and the upstream is the Gemini API's OpenAI-compatible endpoint;
 * anything else is refused BY NAME, so the self-test can fail closed in production.
 * Boundary: pure parsing of an env record; never logs or returns a key.
 */
import { z } from 'zod';

/** The only places prompts may go: the owner's gateway, public or on the Docker network. */
const ALLOWED_LLM_SERVICE_ORIGINS: readonly string[] = [
  'https://llm.lehana.in',
  'http://llm-service:8095',
];

/** Google's OpenAI-compatible Gemini API endpoint (free tier). */
export const DEFAULT_LLM_UPSTREAM_URL = 'https://generativelanguage.googleapis.com/v1beta/openai';

/** Free-tier models: the newer one first, the other as failover (both answered in under 2 s, 2026-11-19). */
export const DEFAULT_LLM_MODELS: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];

/** 90% of the free tier's 500 requests per day per model. */
export const DEFAULT_DAILY_LIMIT = 450;
/** A typo guard: no free tier allows anywhere near this many requests a day. */
const MAX_DAILY_LIMIT = 100_000;

const INCOMPLETE = 'needs LLM_SERVICE_URL, LLM_SERVICE_KEY and LLM_UPSTREAM_KEY set together';
const OFF_LIST = 'is not on the outbound allow-list';

/** A setting present but refused; the reason is fixed text, never the value. */
export interface RefusedSetting {
  readonly name: string;
  readonly reason: string;
}

/** The owner's LLM gateway, present only when every setting is complete and allowed. */
export interface LlmServiceConfig {
  readonly url: string;
  readonly internalKey: string;
  readonly upstreamUrl: string;
  readonly upstreamKey: string;
  /** How the gateway's usage log names this app. */
  readonly ref: string;
  readonly models: readonly string[];
  /** Requests per day for each model in `models`. */
  readonly dailyLimits: ReadonlyMap<string, number>;
}

export interface LlmSettings {
  readonly llmService: LlmServiceConfig | undefined;
  readonly refused: readonly RefusedSetting[];
}

/** A value that is blank after trimming counts as absent. */
const blankIsAbsent = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

/** The LLM_* part of the environment schema (merged into config.ts). */
export const llmEnvShape = {
  LLM_SERVICE_URL: blankIsAbsent,
  LLM_SERVICE_KEY: blankIsAbsent,
  LLM_UPSTREAM_URL: z.string().trim().min(1).default(DEFAULT_LLM_UPSTREAM_URL),
  LLM_UPSTREAM_KEY: blankIsAbsent,
  LLM_SERVICE_REF: z.string().trim().min(1).default('hawa-ghadi'),
  LLM_MODELS: z.string().optional(),
  LLM_DAILY_LIMITS: z.string().optional(),
};

type LlmEnv = z.infer<z.ZodObject<typeof llmEnvShape>>;

const dailyLimitSchema = z.coerce.number().int().min(1).max(MAX_DAILY_LIMIT);

/** A comma list without blanks. */
function splitList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/**
 * True when `raw` is exactly an allowed origin: no credentials, path, query or fragment, so
 * `https://llm.lehana.in@evil.example` or `…/byok?x=` never pass.
 * @example
 * isAllowedServiceUrl('https://llm.lehana.in.evil.example'); // false
 */
export function isAllowedServiceUrl(raw: string): boolean {
  if (!URL.canParse(raw)) return false;
  const url = new URL(raw);
  const bare = url.username === '' && url.password === '' && url.search === '' && url.hash === '';
  return bare && url.pathname === '/' && ALLOWED_LLM_SERVICE_ORIGINS.includes(url.origin);
}

/**
 * True when `raw` is the Gemini API's OpenAI-compatible endpoint (a trailing slash is fine).
 * @example
 * isAllowedUpstreamUrl('https://generativelanguage.googleapis.com/v1beta/openai/'); // true
 */
export function isAllowedUpstreamUrl(raw: string): boolean {
  return raw.replace(/\/+$/, '') === DEFAULT_LLM_UPSTREAM_URL;
}

/**
 * Gateway settings from the environment. Nothing set = offline by choice (no refusal); a
 * disallowed URL or an incomplete set is refused by name. Per-model limits follow model order,
 * and a model without its own reuses the last one given. A non-numeric limit throws at startup.
 * @example
 * llmSettingsFrom({ ...env, LLM_SERVICE_URL: 'https://evil.example' }).refused[0]?.name; // 'LLM_SERVICE_URL'
 */
export function llmSettingsFrom(env: LlmEnv): LlmSettings {
  const listed = splitList(env.LLM_MODELS);
  const models = Object.freeze(listed.length > 0 ? listed : [...DEFAULT_LLM_MODELS]);
  const limits = splitList(env.LLM_DAILY_LIMITS).map((item) => dailyLimitSchema.parse(item));
  const dailyLimits = new Map(
    models.map((model, i) => [model, limits[i] ?? limits.at(-1) ?? DEFAULT_DAILY_LIMIT]),
  );
  const { LLM_SERVICE_URL: url, LLM_SERVICE_KEY: internalKey, LLM_UPSTREAM_KEY: upstreamKey } = env;
  if (url === undefined && internalKey === undefined && upstreamKey === undefined) {
    return { llmService: undefined, refused: [] };
  }
  if (url === undefined || internalKey === undefined || upstreamKey === undefined) {
    return { llmService: undefined, refused: [{ name: 'LLM_SERVICE_URL', reason: INCOMPLETE }] };
  }
  const refused: RefusedSetting[] = [];
  if (!isAllowedServiceUrl(url)) refused.push({ name: 'LLM_SERVICE_URL', reason: OFF_LIST });
  if (!isAllowedUpstreamUrl(env.LLM_UPSTREAM_URL)) {
    refused.push({ name: 'LLM_UPSTREAM_URL', reason: 'is not the Gemini API endpoint' });
  }
  if (refused.length > 0) return { llmService: undefined, refused };
  const upstreamUrl = env.LLM_UPSTREAM_URL;
  const llmService = { url, internalKey, upstreamUrl, upstreamKey, ref: env.LLM_SERVICE_REF };
  return { llmService: Object.freeze({ ...llmService, models, dailyLimits }), refused: [] };
}
