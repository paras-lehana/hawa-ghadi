/**
 * Concurrency gate — the in-flight cap on model calls.
 *
 * Responsibility: cap simultaneous model calls per instance so a burst cannot exhaust memory, the
 * gateway's per-client minute budget or the free-tier quota. Only `generateJson` holds a slot, for
 * exactly as long as the model works, so plans, cache hits, refusals and offline answers never
 * wait. Boundary: rejects at once rather than queueing (a fast offline answer beats a timeout);
 * failover, budgets and timeouts live in genai-client.ts.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import {
  type GenAiClient,
  type GenAiResult,
  type JsonRequest,
  genAiError,
} from './genai-client.js';

export interface ConcurrencyGate {
  run<T>(task: () => Promise<Result<T>>): Promise<Result<T>>;
  readonly inFlight: number;
}

/**
 * A gate allowing at most `max` tasks at once; beyond that, RATE_LIMITED.
 * @example
 * const gate = createConcurrencyGate(4); await gate.run(() => task());
 */
export function createConcurrencyGate(max: number): ConcurrencyGate {
  let inFlight = 0;
  return {
    async run(task) {
      if (inFlight >= max) return err(appError('RATE_LIMITED'));
      inFlight += 1;
      try {
        return await task();
      } finally {
        inFlight -= 1;
      }
    },
    get inFlight() {
      return inFlight;
    },
  };
}

/**
 * Gates `client`'s model calls; a full gate fails with reason `upstream_error`, so the service
 * serves its labelled offline twin. An unconfigured client is returned as is (nothing to cap).
 * @example
 * const genai = gateModelCalls(createGenAiClient(options), createConcurrencyGate(4));
 */
export function gateModelCalls(client: GenAiClient, gate: ConcurrencyGate): GenAiClient {
  if (!client.configured) return client;
  const generateJson = async <T>(req: JsonRequest<T>): Promise<GenAiResult<T>> => {
    // The model's result travels through the gate as a value; a full gate becomes a GenAiError.
    const slot = await gate.run(async () => ok(await client.generateJson(req)));
    const busy = genAiError('upstream_error', 'RATE_LIMITED', 'every model slot is busy');
    return slot.ok ? slot.value : err(busy);
  };
  return { configured: true, models: client.models, generateJson };
}
