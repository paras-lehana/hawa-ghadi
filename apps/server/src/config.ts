/**
 * Runtime configuration — the only module that reads `process.env`.
 *
 * Responsibility: one typed, frozen config with safe defaults; the LLM part goes through the
 * allow-list in llm-config.ts, and the air-data upstreams are fixed HTTPS origins the self-test
 * checks. Boundary: everything else receives config as a parameter, so tests never touch the env.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import {
  type LlmServiceConfig,
  type RefusedSetting,
  llmEnvShape,
  llmSettingsFrom,
} from './llm-config.js';

/** 45 s per model attempt: the slower free model answered in 25.8 s (probe, 2026-10-20). */
const DEFAULT_LLM_TIMEOUT_MS = 45_000;
const MAX_LLM_TIMEOUT_MS = 110_000;
/** Traefik is the one trusted proxy; the Cloudflare hop is proven by http/client-key.ts. */
const MAX_TRUST_PROXY_HOPS = 5;

/** The web build sits next to this package (`apps/server/dist` → `apps/web/dist`). */
const DEFAULT_WEB_DIST_DIR = fileURLToPath(new URL('../../web/dist', import.meta.url));

/** Open-Meteo (free, no key, CC BY 4.0): the CAMS air-quality forecast and GeoNames search. */
const OPEN_METEO = {
  airQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
} as const;

export type NodeEnv = 'production' | 'development' | 'test';
export type { LlmServiceConfig, RefusedSetting };

/** The air-data endpoints; the self-test refuses any host off the upstream allow-list. */
export interface UpstreamUrls {
  readonly airQuality: string;
  readonly geocoding: string;
}

/** Typed, immutable server configuration. */
export interface ServerConfig {
  readonly port: number;
  /** Absent: every AI feature answers with its labelled offline twin. */
  readonly llmService: LlmServiceConfig | undefined;
  /** Per model attempt. */
  readonly llmTimeoutMs: number;
  readonly trustProxyHops: number;
  readonly webDistDir: string;
  readonly nodeEnv: NodeEnv;
  readonly appVersion: string;
  readonly upstreams: UpstreamUrls;
  /** Settings present but refused by an allow-list; the self-test reads these. */
  readonly refused: readonly RefusedSetting[];
}

const int = (min: number, max: number, fallback: number) =>
  z.coerce.number().int().min(min).max(max).default(fallback);

const envSchema = z.object({
  PORT: int(1, 65_535, 8080),
  LLM_TIMEOUT_MS: int(1, MAX_LLM_TIMEOUT_MS, DEFAULT_LLM_TIMEOUT_MS),
  TRUST_PROXY_HOPS: int(0, MAX_TRUST_PROXY_HOPS, 1),
  WEB_DIST_DIR: z.string().trim().min(1).optional(),
  NODE_ENV: z.enum(['production', 'development', 'test']).default('development'),
  ...llmEnvShape,
});

/** The version in this package's package.json (same relative path from src/ and dist/). */
function readAppVersion(): string {
  const raw: unknown = JSON.parse(
    readFileSync(fileURLToPath(new URL('../package.json', import.meta.url)), 'utf8'),
  );
  const parsed = z.object({ version: z.string().min(1) }).safeParse(raw);
  return parsed.success ? parsed.data.version : '0.0.0';
}

/**
 * Parses the environment. Invalid numbers throw at startup on purpose: a misconfigured service
 * should fail its deploy, not serve.
 * @example
 * loadConfig({ PORT: '3000' }).port; // 3000
 */
export function loadConfig(
  env: Readonly<Record<string, string | undefined>> = process.env,
): ServerConfig {
  const parsed = envSchema.parse(env);
  const llm = llmSettingsFrom(parsed);
  return Object.freeze({
    port: parsed.PORT,
    llmService: llm.llmService,
    llmTimeoutMs: parsed.LLM_TIMEOUT_MS,
    trustProxyHops: parsed.TRUST_PROXY_HOPS,
    webDistDir: parsed.WEB_DIST_DIR ?? DEFAULT_WEB_DIST_DIR,
    nodeEnv: parsed.NODE_ENV,
    appVersion: readAppVersion(),
    upstreams: OPEN_METEO,
    refused: llm.refused,
  });
}
