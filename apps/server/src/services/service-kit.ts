/**
 * Service kit — the one pipeline every GenAI job runs.
 *
 * Responsibility: serve a cached answer (50 × 30 min, keyed by SHA-256 of redacted input), or make
 * ONE model call with a fresh prompt nonce, run core's guard on the reply and fall back to the
 * labelled offline twin. Boundary: orchestration only; prompts, guards and twins live in core.
 */
import { createHash, randomBytes } from 'node:crypto';
import type { Provenance } from '@hawa-ghadi/core';
import type { z } from 'zod';
import type { Logger } from '../logger.js';
import type { GenAiClient } from './genai-client.js';
import { type LruCache, createLruCache } from './lru-cache.js';
import { type ProvenanceTracker, createProvenanceTracker } from './provenance.js';

/** A demo session rarely produces more than a few dozen distinct households or questions. */
const ANSWER_CACHE_ENTRIES = 50;
/** The air cache's lifetime, so an answer never outlives the forecast it read. */
const ANSWER_CACHE_TTL_MS = 30 * 60 * 1_000;
/** 8 random bytes → 16 hex characters, inside core's nonce pattern /^[a-f0-9]{8,32}$/. */
const NONCE_BYTES = 8;

/** Collaborators every GenAI service receives. */
export interface ServiceDeps {
  readonly genai: GenAiClient;
  readonly now: () => number;
  readonly logger: Logger;
}

/** A finished answer with the provenance it was produced under. */
export interface Answered<V> {
  readonly value: V;
  readonly provenance: Provenance;
}

/** What one GenAI job supplies to the pipeline. */
export interface ModelJob<R, V> {
  /** Provenance step name, e.g. `explain`. */
  readonly name: string;
  /** Cache-key parts, every one already sanitised and redacted. */
  readonly key: readonly string[];
  /** Builds the prompt with a fresh nonce (only on a cache miss). */
  readonly prompt: (nonce: string) => { readonly system: string; readonly user: string };
  readonly schema: z.ZodType<R>;
  readonly maxOutputTokens: number;
  /** Core's guard: the checked answer, or undefined to refuse the reply. */
  readonly accept: (reply: R) => V | undefined;
  /** The labelled deterministic twin. */
  readonly offline: () => V;
}

/**
 * The answer cache one service keeps.
 * @example
 * const cache = createAnswerCache<string[]>(Date.now);
 */
export function createAnswerCache<V>(now: () => number): LruCache<Answered<V>> {
  return createLruCache({ maxEntries: ANSWER_CACHE_ENTRIES, ttlMs: ANSWER_CACHE_TTL_MS, now });
}

/** Runs the model once; records the model step, or why the offline twin answers. */
async function askModel<R, V>(
  deps: ServiceDeps,
  tracker: ProvenanceTracker,
  job: ModelJob<R, V>,
  signal: AbortSignal,
): Promise<R | undefined> {
  // Security: a fresh nonce per call, so pasted text cannot guess the closing delimiter.
  const { system, user } = job.prompt(randomBytes(NONCE_BYTES).toString('hex'));
  const request = { system, prompt: user, schema: job.schema, signal };
  const result = await deps.genai.generateJson({
    ...request,
    maxOutputTokens: job.maxOutputTokens,
  });
  if (result.ok) {
    tracker.model(job.name, result.value.model, result.value.ms);
    return result.value.value;
  }
  const { reason, internalHint = 'none' } = result.error;
  tracker.fallback(reason);
  if (reason !== 'not_configured') {
    deps.logger.log('WARNING', 'model fell back offline', { job: job.name, reason, internalHint });
  }
  return undefined;
}

/**
 * Serves `job` from cache, or asks the model once and guards the reply; the offline twin answers
 * when no model replied or the guard refused. Only guarded model answers are cached, so a passing
 * outage never pins the offline text.
 * @example
 * const { value, provenance } = await runModelJob(deps, cache, job, signal);
 */
export async function runModelJob<R, V>(
  deps: ServiceDeps,
  cache: LruCache<Answered<V>>,
  job: ModelJob<R, V>,
  signal: AbortSignal,
  tracker: ProvenanceTracker = createProvenanceTracker(deps.now),
): Promise<Answered<V>> {
  const key = createHash('sha256').update(job.key.join('\u0000')).digest('hex');
  const lookupAt = deps.now();
  const cached = cache.get(key);
  if (cached !== undefined) {
    // Efficiency: the same input never costs a second model call within the half hour.
    tracker.cacheHit(cached.provenance, lookupAt);
    return { value: cached.value, provenance: tracker.build(cached.provenance.mode) };
  }
  const reply = await askModel(deps, tracker, job, signal);
  const guardAt = deps.now();
  const accepted = reply === undefined ? undefined : job.accept(reply);
  if (reply !== undefined && accepted === undefined) {
    deps.logger.log('WARNING', 'guard refused a model reply', { job: job.name });
  }
  const value = accepted ?? job.offline();
  tracker.rules(accepted === undefined ? `${job.name}-offline` : `${job.name}-guard`, guardAt);
  const provenance = tracker.build(accepted === undefined ? 'offline' : 'gemini');
  if (accepted !== undefined) cache.set(key, { value, provenance });
  return { value, provenance };
}
