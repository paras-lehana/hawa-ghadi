/**
 * GenAI client — the server's only doorway to a generative model.
 *
 * Responsibility: run one JSON request across the configured models with per-attempt timeouts,
 * skip models whose daily budget is spent, fail over on transient errors (remembering the last good
 * model), zod-validate replies, and say WHY no model answered (`daily_quota`, `upstream_error`,
 * `not_configured`) for the response's provenance. Boundary: the transport is the injected
 * `ModelCaller`; errors carry status codes only, never a key or upstream text.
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

/** One call to one model — what the transport adapter receives. */
export interface ModelCall {
  readonly model: string;
  readonly system: string;
  readonly prompt: string;
  readonly maxOutputTokens: number;
  readonly signal: AbortSignal;
}

/** Performs one model call; throws on failure (errors may carry an HTTP `status`). */
export type ModelCaller = (call: ModelCall) => Promise<string | undefined>;

export interface JsonRequest<T> extends Omit<ModelCall, 'model' | 'signal'> {
  readonly schema: z.ZodType<T>;
  readonly signal?: AbortSignal;
}

/** An AppError that also says why no model answered (core's OFFLINE_REASONS). */
export interface GenAiError extends AppError {
  readonly reason: OfflineReason;
}

export type GenAiResult<T> = Result<{ value: T; model: string; ms: number }, GenAiError>;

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

/**
 * HTTP status carried by a transport error, if any.
 * @example
 * statusOf(Object.assign(new Error('x'), { status: 429 })); // 429
 */
export function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined;
  return typeof error.status === 'number' ? error.status : undefined;
}

/**
 * True when another model may succeed; unknown failures (resets, no status) count as transient.
 * @example
 * isRetryableStatus(403); // false
 */
export function isRetryableStatus(status: number | undefined): boolean {
  return status === undefined || RETRYABLE_STATUSES.has(status);
}

/**
 * Models in failover order: the last one that worked first, then the configured order.
 * @example
 * failoverOrder(['a', 'b', 'c'], 'c'); // ['c', 'a', 'b']
 */
export function failoverOrder(models: readonly string[], preferred: string | undefined): string[] {
  return [...models.filter((m) => m === preferred), ...models.filter((m) => m !== preferred)];
}

/** One attempt's outcome: the reply text, or why it failed and whether the next model may help. */
type Attempt = { readonly text: string } | { readonly retryable: boolean; readonly hint: string };

/**
 * The error a failed generation returns.
 * @example
 * genAiError('daily_quota', 'UPSTREAM_FAILURE', 'every model spent').reason; // 'daily_quota'
 */
export function genAiError(
  reason: OfflineReason,
  code: AppError['code'],
  hint: string,
): GenAiError {
  return { ...appError(code, undefined, hint), reason };
}

/** One attempt, bounded by its signal even when the caller ignores it. */
async function attempt(
  caller: ModelCaller,
  call: ModelCall,
  timeout: AbortSignal,
): Promise<Attempt> {
  const aborted = new Promise<never>((_resolve, reject) => {
    if (call.signal.aborted) reject(new Error('aborted'));
    call.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
  });
  try {
    const text = await Promise.race([caller(call), aborted]);
    if (text !== undefined && text.trim().length > 0) return { text };
    return { retryable: true, hint: 'empty response' };
  } catch (error: unknown) {
    if (timeout.aborted) return { retryable: true, hint: 'timeout' };
    const status = statusOf(error);
    return { retryable: isRetryableStatus(status), hint: `status ${status ?? 'none'}` };
  }
}

/**
 * A failover client over `models`; a budget with no limits never runs out (failover tests).
 * @example
 * const client = createGenAiClient({ caller, models: ['a', 'b'], timeoutMs: 45_000, now: Date.now, budget });
 */
export function createGenAiClient(options: {
  readonly caller: ModelCaller;
  readonly models: readonly string[];
  readonly timeoutMs: number;
  readonly now: () => number;
  readonly budget: DailyBudget;
}): GenAiClient {
  const { caller, models, timeoutMs, now, budget } = options;
  let preferred: string | undefined;

  const generateJson = async <T>(req: JsonRequest<T>): Promise<GenAiResult<T>> => {
    // A spent model is skipped; when all are spent the service answers offline with that reason.
    const order = failoverOrder(models, preferred).filter((model) => budget.available(model));
    if (order.length === 0) {
      return err(genAiError('daily_quota', 'UPSTREAM_FAILURE', 'every model spent its budget'));
    }
    const { system, prompt, maxOutputTokens } = req;
    let [timedOut, hint] = [false, 'no attempt made'];
    for (const model of order) {
      // Efficiency: a client that already left needs no further attempt.
      if (req.signal?.aborted === true) break;
      budget.spend(model);
      const startedAt = now();
      const timeout = AbortSignal.timeout(timeoutMs);
      const signal = req.signal === undefined ? timeout : AbortSignal.any([req.signal, timeout]);
      const result = await attempt(
        caller,
        { model, system, prompt, maxOutputTokens, signal },
        timeout,
      );
      const parsed = 'text' in result ? parseModelJson(result.text, req.schema) : undefined;
      if (parsed?.ok === true) {
        preferred = model;
        return ok({ value: parsed.value, model, ms: now() - startedAt });
      }
      timedOut ||= timeout.aborted;
      hint = `${model}: ${'hint' in result ? result.hint : (parsed?.error.internalHint ?? '')}`;
      if ('retryable' in result && !result.retryable) break;
    }
    return err(
      genAiError('upstream_error', timedOut ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FAILURE', hint),
    );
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
