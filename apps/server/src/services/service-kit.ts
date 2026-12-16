/**
 * Service kit: the one pipeline every GenAI job runs.
 *
 * Responsibility: serve a cached answer (keyed by SHA-256 of the redacted input), or make a model
 * call with a fresh prompt nonce, run core's guard on the reply (a refused reply gets one more try
 * under core's retry rule) and fall back to the labelled offline twin. Boundary: orchestration
 * only; prompts, guards and twins live in core.
 */
import { type Provenance, RETRY_AFTER_CHECK_RULE } from '@hawa-ghadi/core';
import { createHash, randomBytes } from 'node:crypto';
import type { z } from 'zod';
import type { Logger } from '../logger.js';
import { MINUTE_MS } from '../time.js';
import type { GenAiClient } from './genai-client.js';
import { type LruCache, createLruCache } from './lru-cache.js';
import type { ProvenanceTracker } from './provenance.js';

/** A demo session rarely produces more than a few dozen distinct households or questions. */
const ANSWER_CACHE_ENTRIES = 50;
/** Half the air cache's hour, so an answer never outlives the forecast it read. */
const ANSWER_CACHE_TTL_MS = 30 * MINUTE_MS;
/** 8 random bytes → 16 hex characters, inside core's nonce pattern /^[a-f0-9]{8,32}$/. */
const NONCE_BYTES = 8;
/**
 * One AI job ends within this time, counting the wait for a model slot, the first reply and, after
 * a refused reply, the second try (which gets whatever time is left). Inside the 100 s a proxy such
 * as Cloudflare waits for an answer, with the HTTP server's margin on top.
 */
export const AI_JOB_MS = 75_000;

/** Collaborators every GenAI job receives. */
export interface JobDeps {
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
 * The answer cache one job keeps.
 * @example
 * const cache = createAnswerCache<string[]>(Date.now);
 */
export function createAnswerCache<V>(now: () => number): LruCache<Answered<V>> {
  return createLruCache({ maxEntries: ANSWER_CACHE_ENTRIES, ttlMs: ANSWER_CACHE_TTL_MS, now });
}

/**
 * Runs the model once; records the model step, or why the offline twin answers. A second try
 * (after the guard turned the first reply down) carries the retry rule, and its failure records no
 * reason: the model did answer, the guard refused it.
 */
async function askModel<R, V>(
  deps: JobDeps,
  tracker: ProvenanceTracker,
  job: ModelJob<R, V>,
  signal: AbortSignal,
  secondTry = false,
): Promise<R | undefined> {
  // A fresh nonce per call, so pasted text cannot guess the closing delimiter.
  const { system, user } = job.prompt(randomBytes(NONCE_BYTES).toString('hex'));
  const result = await deps.genai.generateJson({
    system: secondTry ? `${system}\n${RETRY_AFTER_CHECK_RULE}` : system,
    prompt: user,
    schema: job.schema,
    signal,
    maxOutputTokens: job.maxOutputTokens,
  });
  if (result.ok) {
    const { model, route, ms } = result.value;
    tracker.model(job.name, model, ms);
    // The owner's view of how often a backup key or the last resort answered.
    if (route !== model)
      deps.logger.log('INFO', 'answered through a backup route', { job: job.name, route });
    return result.value.value;
  }
  const { reason, internalHint = 'none' } = result.error;
  if (!secondTry) tracker.fallback(reason);
  if (reason !== 'not_configured') {
    deps.logger.log('WARNING', 'model fell back offline', { job: job.name, reason, internalHint });
  }
  return undefined;
}

/** The model's reply after the guard, given one more try when the guard refuses the first. */
async function guardedReply<R, V>(
  deps: JobDeps,
  tracker: ProvenanceTracker,
  job: ModelJob<R, V>,
  signal: AbortSignal,
): Promise<V | undefined> {
  const reply = await askModel(deps, tracker, job, signal);
  if (reply === undefined) return undefined;
  const accepted = job.accept(reply);
  if (accepted !== undefined) return accepted;
  deps.logger.log('WARNING', 'guard refused a model reply', { job: job.name });
  const second = await askModel(deps, tracker, job, signal, true);
  const retried = second === undefined ? undefined : job.accept(second);
  if (second !== undefined && retried === undefined) {
    deps.logger.log('WARNING', 'guard refused the second reply too', { job: job.name });
  }
  return retried;
}

/**
 * Serves `job` from cache, or asks the model and guards the reply (twice at most); the offline twin
 * answers when no model replied or the guard refused both. Only guarded model answers are cached,
 * so a passing outage never pins the offline text.
 * @example
 * const { value, provenance } = await runModelJob(deps, cache, job, signal, tracker);
 */
export async function runModelJob<R, V>(
  deps: JobDeps,
  cache: LruCache<Answered<V>>,
  job: ModelJob<R, V>,
  signal: AbortSignal,
  tracker: ProvenanceTracker,
): Promise<Answered<V>> {
  const key = createHash('sha256').update(job.key.join('\u0000')).digest('hex');
  const lookupAt = deps.now();
  const cached = cache.get(key);
  if (cached !== undefined) {
    tracker.cacheHit(cached.provenance, lookupAt);
    return { value: cached.value, provenance: tracker.build(cached.provenance.mode) };
  }
  const deadline = AbortSignal.any([signal, AbortSignal.timeout(AI_JOB_MS)]);
  const accepted = await guardedReply(deps, tracker, job, deadline);
  const guardAt = deps.now();
  const value = accepted ?? job.offline();
  tracker.rules(accepted === undefined ? `${job.name}-offline` : `${job.name}-guard`, guardAt);
  const provenance = tracker.build(accepted === undefined ? 'offline' : 'gemini');
  if (accepted !== undefined) cache.set(key, { value, provenance });
  return { value, provenance };
}
