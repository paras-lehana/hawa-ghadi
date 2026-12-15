/**
 * Retry timing for model calls: how many rounds over the models one generation may make, the pause
 * between rounds and the time the whole generation may take.
 *
 * Responsibility: the numbers and the one wait the failover client needs to ride out a brief
 * overload ("high demand" on every model at once) without ever outliving the request. Boundary:
 * timing only; which failures are worth a retry is decided in genai-client.ts.
 */

/** Rounds over the model list: a later round rides out an overload that failed every model. */
export const MAX_ROUNDS = 3;
/** The pause before round n is n times this, so the rounds spread over a few seconds. */
export const ROUND_PAUSE_MS = 1_500;
/** One generation may spend two full attempts' time across all of its rounds and pauses. */
const ATTEMPTS_PER_GENERATION = 2;

/**
 * The longest one generation (every round and pause) may take for a per-attempt timeout.
 * @example
 * generationBudgetMs(20_000); // 40000
 */
export function generationBudgetMs(timeoutMs: number): number {
  return timeoutMs * ATTEMPTS_PER_GENERATION;
}

/**
 * Waits `ms`, or less when `signal` aborts first (a client that left needs no further round).
 * @example
 * await pauseFor(1_500, request.signal);
 */
export function pauseFor(ms: number, signal: AbortSignal | undefined): Promise<void> {
  if (signal?.aborted === true) return Promise.resolve();
  return new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
  });
}
