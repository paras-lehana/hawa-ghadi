/**
 * Concurrency gate: the in-flight cap on model calls.
 *
 * Responsibility: cap simultaneous model calls per instance so a burst cannot exhaust memory, the
 * gateway's per-client minute budget or the free-tier quota; only `generateJson` holds a slot, so
 * plans, cache hits, refusals and offline answers never wait. Boundary: a full gate refuses at once
 * rather than queueing, because a fast offline answer beats a timeout.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import type { GenAiClient, GenAiResult, JsonRequest } from './genai-client.js';

export interface ConcurrencyGate {
  /** Runs `task` in a free slot; with every slot taken it refuses with RATE_LIMITED instead. */
  run<T>(task: () => Promise<T>): Promise<Result<T>>;
  readonly inFlight: number;
}

/**
 * A gate allowing at most `max` tasks at once.
 * @example
 * const gate = createConcurrencyGate(4); const slot = await gate.run(() => task());
 */
export function createConcurrencyGate(max: number): ConcurrencyGate {
  let inFlight = 0;
  return {
    async run(task) {
      if (inFlight >= max) {
        return err(appError('RATE_LIMITED', undefined, 'every model slot is busy'));
      }
      inFlight += 1;
      try {
        return ok(await task());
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
 * Gates `client`'s model calls. The model's own result passes through untouched; a full gate keeps
 * its RATE_LIMITED error and adds reason `upstream_error`, so the service serves its labelled
 * offline twin. An unconfigured client is returned as is (nothing to cap).
 * @example
 * const genai = gateModelCalls(createGenAiClient(options), createConcurrencyGate(4));
 */
export function gateModelCalls(client: GenAiClient, gate: ConcurrencyGate): GenAiClient {
  if (!client.configured) return client;
  const generateJson = async <T>(req: JsonRequest<T>): Promise<GenAiResult<T>> => {
    const slot = await gate.run(() => client.generateJson(req));
    return slot.ok ? slot.value : err({ ...slot.error, reason: 'upstream_error' });
  };
  return { configured: true, models: client.models, generateJson };
}
