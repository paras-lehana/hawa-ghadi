/**
 * Model call shapes: one call, its transport, and the routes the failover client walks.
 *
 * Responsibility: the types every transport and the client share, plus the order in which routes
 * are tried (the last good free route first, the last-resort routes always at the end). Boundary:
 * types and one pure function; the client is genai-client.ts, the routes are built in
 * model-routes.ts.
 */
import type { Result } from '@hawa-ghadi/core';

/** One call to one model: what the transport receives. */
export interface ModelCall {
  readonly model: string;
  readonly system: string;
  readonly prompt: string;
  readonly maxOutputTokens: number;
  readonly signal: AbortSignal;
}

/** The gateway or Google answered with an HTTP error; only its status is kept. */
interface TransportFailure {
  readonly status: number;
}

/** One transport call's outcome: the reply text (undefined when it holds none) or the HTTP failure. */
export type TransportReply = Result<string | undefined, TransportFailure>;

/** Performs one model call; a network failure or an abort rejects instead of returning. */
export type ModelCaller = (call: ModelCall) => Promise<TransportReply>;

/** One way to reach a model: a model through one free-tier key, or the gateway's last resort. */
export interface ModelRoute {
  /** Unique name, also the daily budget's: `model`, `model#2`… or `model@endpoint`. */
  readonly id: string;
  /** The model that answers: the badge names it. */
  readonly model: string;
  /** Tried only after every free route in a round; never becomes the preferred route. */
  readonly lastResort: boolean;
  readonly call: ModelCaller;
}

/**
 * Routes in failover order: the last free route that worked, the other free routes as configured,
 * then the last-resort routes.
 * @example
 * failoverOrder(routes, 'model-c').map((route) => route.id); // ['model-c', 'model-a', 'model-b']
 */
export function failoverOrder(
  routes: readonly ModelRoute[],
  preferred: string | undefined,
): ModelRoute[] {
  const free = routes.filter((route) => !route.lastResort);
  return [
    ...free.filter((route) => route.id === preferred),
    ...free.filter((route) => route.id !== preferred),
    ...routes.filter((route) => route.lastResort),
  ];
}
