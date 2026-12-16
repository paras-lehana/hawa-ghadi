/**
 * LLM gateway settings and the outbound allow-list (the SSRF guard for prompts).
 *
 * Responsibility: turn the LLM_* variables into gateway settings, accepted only when the URL is one
 * of two known origins and the upstream is the Gemini API's OpenAI-compatible endpoint; anything
 * else is refused BY NAME, so the self-test can fail closed in production. Backup free-tier keys,
 * the direct path to that same endpoint and the gateway's last-resort endpoint are parsed here too.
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

/**
 * Free-tier models: the newer one first, the others as failover (both lite models answered in under
 * 2 s on 2026-11-19; the "latest" lite alias joined on 2026-12-15 as a third, separately named route).
 */
export const DEFAULT_LLM_MODELS: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
];

/** 90% of the free tier's 500 requests per day per model. */
export const DEFAULT_DAILY_LIMIT = 450;

/**
 * Models for the gateway's last-resort endpoint (Gemini on Vertex AI, paid from the owner's trial
 * credit): the lite models, which answered JSON in about a second on 2026-12-16 without spending
 * the output budget on thinking.
 */
export const DEFAULT_LAST_RESORT_MODELS: readonly string[] = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
];
/** Requests per day per last-resort model: a cap on the credit, far above a normal day's need. */
export const DEFAULT_LAST_RESORT_DAILY_LIMIT = 200;
/** An llm-service server-key endpoint name, as its `/smk/<name>` route spells it. */
const ENDPOINT_NAME = /^[a-z0-9][a-z0-9-]{0,39}$/;
/** A typo guard: no free tier allows anywhere near this many requests a day. */
export const MAX_DAILY_LIMIT = 100_000;

const INCOMPLETE = 'needs LLM_SERVICE_URL, LLM_SERVICE_KEY and LLM_UPSTREAM_KEY set together';
const OFF_LIST = 'is not on the outbound allow-list';
const NOT_GEMINI = 'is not the Gemini API endpoint';

/** A comma list without blanks. */
function splitList(value: string | undefined): string[] {
  return (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

/** A value that is blank after trimming counts as absent (an empty `KEY=` line in .env). */
export const blankIsAbsent = z
  .string()
  .trim()
  .transform((value) => (value === '' ? undefined : value))
  .optional();

const commaList = z.string().optional().transform(splitList);

/** The gateway's last-resort endpoint name; anything else fails the parse at startup. */
const endpointName = blankIsAbsent.refine(
  (name) => name === undefined || ENDPOINT_NAME.test(name),
  {
    message: 'must be an llm-service endpoint name',
  },
);

/** One daily limit as written in the env: a whole number of requests from 1 to the typo guard. */
const dailyLimitSchema = z
  .string()
  .transform((item) => Number(item))
  .pipe(z.number().int().min(1).max(MAX_DAILY_LIMIT));

/**
 * The LLM_* part of the environment schema (merged into config.ts). A non-numeric daily limit
 * fails the parse, so it throws at startup like every other invalid number.
 */
export const llmEnvShape = {
  LLM_SERVICE_URL: blankIsAbsent,
  LLM_SERVICE_KEY: blankIsAbsent,
  LLM_UPSTREAM_URL: z.string().trim().min(1).default(DEFAULT_LLM_UPSTREAM_URL),
  LLM_UPSTREAM_KEY: blankIsAbsent,
  LLM_SERVICE_REF: z.string().trim().min(1).default('hawa-ghadi'),
  LLM_MODELS: commaList,
  LLM_DAILY_LIMITS: commaList.pipe(z.array(dailyLimitSchema)),
  /** More Gemini API free-tier keys (each from its own no-billing project), tried in order. */
  LLM_BACKUP_KEYS: commaList,
  /** `off` stops the direct call to the Gemini endpoint when the gateway itself refuses. */
  LLM_DIRECT_FALLBACK: z.enum(['on', 'off']).default('on'),
  LLM_LAST_RESORT: endpointName,
  LLM_LAST_RESORT_MODELS: commaList,
  LLM_LAST_RESORT_DAILY_LIMIT: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_DAILY_LIMIT)
    .default(DEFAULT_LAST_RESORT_DAILY_LIMIT),
};

type LlmEnv = z.infer<z.ZodObject<typeof llmEnvShape>>;

/** A setting present but refused; the reason is fixed text, never the value. */
export interface RefusedSetting {
  readonly name: keyof typeof llmEnvShape;
  readonly reason: string;
}

/** The gateway's server-key endpoint, tried only after every free-tier route failed. */
export interface LastResortConfig {
  /** The `/smk/<endpoint>` name; its key stays inside llm-service. */
  readonly endpoint: string;
  readonly models: readonly string[];
  /** Requests per day for each of `models`. */
  readonly dailyLimit: number;
}

/** The owner's LLM gateway, present only when every setting is complete and allowed. */
export interface LlmServiceConfig {
  readonly url: string;
  readonly internalKey: string;
  readonly upstreamUrl: string;
  /** This app's own free-tier key, tried first. */
  readonly upstreamKey: string;
  /** Free-tier keys from other no-billing projects, tried after `upstreamKey` (no repeats). */
  readonly backupKeys: readonly string[];
  /** Send the same call straight to `upstreamUrl` when the gateway itself refuses or is down. */
  readonly directFallback: boolean;
  readonly lastResort: LastResortConfig | undefined;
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

/** The models in failover order: those listed, or the free-tier defaults when none are. */
function modelsFrom(listed: readonly string[]): readonly string[] {
  return Object.freeze(listed.length > 0 ? [...listed] : [...DEFAULT_LLM_MODELS]);
}

/** Each model's daily limit, by position; a model past the last limit given reuses it. */
function dailyLimitsFor(
  models: readonly string[],
  limits: readonly number[],
): ReadonlyMap<string, number> {
  return new Map(
    models.map((model, i) => [model, limits[i] ?? limits.at(-1) ?? DEFAULT_DAILY_LIMIT]),
  );
}

/** The last-resort endpoint when one is named, with its models (or the lite defaults) and cap. */
function lastResortFrom(env: LlmEnv): LastResortConfig | undefined {
  const endpoint = env.LLM_LAST_RESORT;
  if (endpoint === undefined) return undefined;
  const listed = env.LLM_LAST_RESORT_MODELS;
  const models = Object.freeze(listed.length > 0 ? [...listed] : [...DEFAULT_LAST_RESORT_MODELS]);
  return Object.freeze({ endpoint, models, dailyLimit: env.LLM_LAST_RESORT_DAILY_LIMIT });
}

/** The gateway and upstream URLs the allow-list refuses, by name. */
function refusedUrls(serviceUrl: string, upstreamUrl: string): RefusedSetting[] {
  const refused: RefusedSetting[] = [];
  if (!isAllowedServiceUrl(serviceUrl)) refused.push({ name: 'LLM_SERVICE_URL', reason: OFF_LIST });
  if (!isAllowedUpstreamUrl(upstreamUrl)) {
    refused.push({ name: 'LLM_UPSTREAM_URL', reason: NOT_GEMINI });
  }
  return refused;
}

/**
 * Gateway settings from the parsed environment. Nothing set = offline by choice (no refusal); an
 * incomplete set or a URL off the allow-list is refused by name.
 * @example
 * llmSettingsFrom({ ...env, LLM_SERVICE_URL: 'https://evil.example' }).refused[0]?.name; // 'LLM_SERVICE_URL'
 */
export function llmSettingsFrom(env: LlmEnv): LlmSettings {
  const { LLM_SERVICE_URL: url, LLM_SERVICE_KEY: internalKey, LLM_UPSTREAM_KEY: upstreamKey } = env;
  if (url === undefined && internalKey === undefined && upstreamKey === undefined) {
    return { llmService: undefined, refused: [] };
  }
  if (url === undefined || internalKey === undefined || upstreamKey === undefined) {
    return { llmService: undefined, refused: [{ name: 'LLM_SERVICE_URL', reason: INCOMPLETE }] };
  }
  const refused = refusedUrls(url, env.LLM_UPSTREAM_URL);
  if (refused.length > 0) return { llmService: undefined, refused };
  const models = modelsFrom(env.LLM_MODELS);
  const llmService = {
    url,
    internalKey,
    upstreamUrl: env.LLM_UPSTREAM_URL,
    upstreamKey,
    backupKeys: Object.freeze(
      [...new Set(env.LLM_BACKUP_KEYS)].filter((key) => key !== upstreamKey),
    ),
    directFallback: env.LLM_DIRECT_FALLBACK === 'on',
    lastResort: lastResortFrom(env),
    ref: env.LLM_SERVICE_REF,
    models,
    dailyLimits: dailyLimitsFor(models, env.LLM_DAILY_LIMITS),
  };
  return { llmService: Object.freeze(llmService), refused: [] };
}
