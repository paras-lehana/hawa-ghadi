/**
 * GenAI client: the server's only doorway to a generative model.
 *
 * Responsibility: try the configured models in turn (the last good one first), skip any whose daily
 * budget is spent, bound each attempt with a timeout, fail over on transient errors, come back for
 * another round after a short pause when every model was briefly overloaded (within one
 * generation's time, retry-timing.ts) and say why no model answered. Boundary: the transport is
 * the injected `ModelCaller`; a failure carries a status, never a key or upstream text.
 */
import {
  type AppError,
  type OfflineReason,
  type Result,
  appError,
  err,
  ok,
} from '@hawa-ghadi/core';
import type { z } from 'zod';
import type { DailyBudget } from './daily-budget.js';
import { parseModelJson } from './model-json.js';
import { MAX_ROUNDS, ROUND_PAUSE_MS, generationBudgetMs, pauseFor } from './retry-timing.js';

/** One call to one model: what the transport receives. */
export interface ModelCall {
  readonly model: string;
  readonly system: string;
  readonly prompt: string;
  readonly maxOutputTokens: number;
  readonly signal: AbortSignal;
}

/** The gateway answered with an HTTP error; only its status is kept. */
interface TransportFailure {
  readonly status: number;
}

/** One transport call's outcome: the reply text (undefined when it holds none) or the HTTP failure. */
export type TransportReply = Result<string | undefined, TransportFailure>;

/** Performs one model call; a network failure or an abort rejects instead of returning. */
export type ModelCaller = (call: ModelCall) => Promise<TransportReply>;

export interface JsonRequest<T> extends Omit<ModelCall, 'model' | 'signal'> {
  readonly schema: z.ZodType<T>;
  readonly signal?: AbortSignal;
}

/** An AppError that also says why no model answered (core's OFFLINE_REASONS). */
interface GenAiError extends AppError {
  readonly reason: OfflineReason;
}

/** A validated answer, the model that gave it and how long that model took. */
interface ModelAnswer<T> {
  readonly value: T;
  readonly model: string;
  readonly ms: number;
}

export type GenAiResult<T> = Result<ModelAnswer<T>, GenAiError>;

export interface GenAiClient {
  readonly configured: boolean;
  readonly models: readonly string[];
  generateJson<T>(req: JsonRequest<T>): Promise<GenAiResult<T>>;
}

/**
 * Worth trying the next model: 400 (a model rejecting an option), 404 (model not offered to this
 * key), 408/429 (quota, overload) and 5xx. 401/403 are key problems no other model fixes.
 */
const RETRYABLE_STATUSES: ReadonlySet<number> = new Set([400, 404, 408, 429, 500, 502, 503, 504]);

/** Why one model gave no usable answer, and whether the next model may help. */
interface Failure {
  readonly retryable: boolean;
  readonly hint: string;
}

/** A model's failure inside one generation, and whether its time ran out. */
interface AttemptFailure extends Failure {
  readonly timedOut: boolean;
}

/**
 * True when another model may succeed; a failure without a status (a reset) counts as transient.
 * @example
 * isRetryableStatus(403); // false
 */
export function isRetryableStatus(status: number | undefined): boolean {
  return status === undefined || RETRYABLE_STATUSES.has(status);
}

/** The failure for a gateway status, or for a call that ended without one. */
function statusFailure(status: number | undefined): Failure {
  return { retryable: isRetryableStatus(status), hint: `status ${status ?? 'none'}` };
}

/**
 * Models in failover order: the last one that worked first, then the configured order.
 * @example
 * failoverOrder(['a', 'b', 'c'], 'c'); // ['c', 'a', 'b']
 */
export function failoverOrder(models: readonly string[], preferred: string | undefined): string[] {
  return [...models.filter((m) => m === preferred), ...models.filter((m) => m !== preferred)];
}

/**
 * The error a failed generation returns.
 * @example
 * genAiError('daily_quota', 'UPSTREAM_FAILURE', 'every model spent').reason; // 'daily_quota'
 */
function genAiError(reason: OfflineReason, code: AppError['code'], hint: string): GenAiError {
  return { ...appError(code, undefined, hint), reason };
}

/** One transport call, bounded by its signal even when the transport ignores it. */
async function attempt(
  caller: ModelCaller,
  call: ModelCall,
  timeout: AbortSignal,
): Promise<Result<string, Failure>> {
  const aborted = new Promise<never>((_resolve, reject) => {
    if (call.signal.aborted) reject(new Error('aborted'));
    call.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });
  try {
    const reply = await Promise.race([caller(call), aborted]);
    if (!reply.ok) return err(statusFailure(reply.error.status));
    const text = reply.value;
    if (text === undefined || text.trim().length === 0) {
      return err({ retryable: true, hint: 'empty response' });
    }
    return ok(text);
  } catch {
    // A network failure or an abort has no status; only the timeout is named.
    return err(timeout.aborted ? { retryable: true, hint: 'timeout' } : statusFailure(undefined));
  }
}

/** Every attempt failed: a timeout when any attempt ran out of time, otherwise a failure. */
function allFailed(timedOut: boolean, hint: string): GenAiError {
  return genAiError('upstream_error', timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FAILURE', hint);
}

/**
 * A failover client over `models`; a budget with no limits never runs out (failover tests).
 * `roundPauseMs` is the pause unit between rounds (tests pass 0).
 * @example
 * const client = createGenAiClient({ caller, models: ['a', 'b'], timeoutMs: 20_000, now: Date.now, budget });
 */
export function createGenAiClient(options: {
  readonly caller: ModelCaller;
  readonly models: readonly string[];
  readonly timeoutMs: number;
  readonly now: () => number;
  readonly budget: DailyBudget;
  readonly roundPauseMs?: number;
}): GenAiClient {
  const { caller, models, timeoutMs, now, budget, roundPauseMs = ROUND_PAUSE_MS } = options;
  let preferred: string | undefined;

  /** The models to try, the last good one first, skipping any with no budget left today. */
  const modelsInBudget = (): string[] =>
    failoverOrder(models, preferred).filter((model) => budget.available(model));

  /** One model's validated answer or its failure; every attempt counts against its budget. */
  const tryModel = async <T>(
    model: string,
    req: JsonRequest<T>,
    attemptMs: number,
  ): Promise<Result<ModelAnswer<T>, AttemptFailure>> => {
    budget.spend(model);
    const startedAt = now();
    const timeout = AbortSignal.timeout(attemptMs);
    const signal = req.signal === undefined ? timeout : AbortSignal.any([req.signal, timeout]);
    const { system, prompt, maxOutputTokens } = req;
    const call = { model, system, prompt, maxOutputTokens, signal };
    const reply = await attempt(caller, call, timeout);
    if (!reply.ok) return err({ ...reply.error, timedOut: timeout.aborted });
    const parsed = parseModelJson(reply.value, req.schema);
    if (parsed.ok) return ok({ value: parsed.value, model, ms: now() - startedAt });
    // A reply that breaks the contract is worth another model's try.
    const hint = parsed.error.internalHint ?? 'model output rejected';
    return err({ retryable: true, hint, timedOut: timeout.aborted });
  };

  /**
   * Tries the models in rounds (a pause before each later round) until one answers, one fails in a
   * way no other model fixes, the generation's time is spent or the client leaves.
   */
  const failOver = async <T>(req: JsonRequest<T>): Promise<GenAiResult<T>> => {
    const deadline = now() + generationBudgetMs(timeoutMs);
    let timedOut = false;
    let hint = 'no attempt made';
    for (let round = 0; round < MAX_ROUNDS; round += 1) {
      const order = modelsInBudget();
      const wait = roundPauseMs * round;
      if (order.length === 0 || deadline - now() <= wait) break;
      if (wait > 0) await pauseFor(wait, req.signal);
      for (const model of order) {
        const left = deadline - now();
        // A client that already left, or a generation out of time, needs no further attempt.
        if (req.signal?.aborted === true || left <= 0) return err(allFailed(timedOut, hint));
        const outcome = await tryModel(model, req, Math.min(timeoutMs, left));
        if (outcome.ok) {
          preferred = model;
          return outcome;
        }
        timedOut ||= outcome.error.timedOut;
        hint = `${model}: ${outcome.error.hint}`;
        if (!outcome.error.retryable) return err(allFailed(timedOut, hint));
      }
    }
    return err(allFailed(timedOut, hint));
  };

  const generateJson = async <T>(req: JsonRequest<T>): Promise<GenAiResult<T>> => {
    // With every model spent, the service answers offline with that reason.
    if (modelsInBudget().length === 0) {
      return err(genAiError('daily_quota', 'UPSTREAM_FAILURE', 'every model spent its budget'));
    }
    return failOver(req);
  };
  return { configured: true, models, generateJson };
}

/**
 * The client when no gateway is configured: every call fails at once with `not_configured`.
 * @example
 * createOfflineGenAiClient().configured; // false
 */
export function createOfflineGenAiClient(): GenAiClient {
  const offline = genAiError('not_configured', 'UPSTREAM_FAILURE', 'no LLM gateway configured');
  return { configured: false, models: [], generateJson: () => Promise.resolve(err(offline)) };
}
