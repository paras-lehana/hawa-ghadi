/**
 * Concurrency gate: the in-flight cap on model calls.
 *
 * Responsibility: cap simultaneous model calls per instance so a burst cannot exhaust memory, the
 * gateway's per-client minute budget or the free-tier quota; only `generateJson` holds a slot, so
 * plans, cache hits, refusals and offline answers never wait. Boundary: a full gate lets a short,
 * bounded line wait for the next free slot (a few people asking at once all get the model) and
 * refuses beyond it, because a fast offline answer beats a timeout.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import type { GenAiClient, GenAiResult, JsonRequest } from './genai-client.js';

export interface ConcurrencyGate {
  /** Runs `task` in a free slot, waiting in line for one; refuses with RATE_LIMITED past the line. */
  run<T>(task: () => Promise<T>): Promise<Result<T>>;
  readonly inFlight: number;
}

/** How many tasks may wait for a slot, and for how long; none by default. */
export interface GateLine {
  readonly maxWaiting: number;
  readonly waitMs: number;
}

const NO_LINE: GateLine = { maxWaiting: 0, waitMs: 0 };

/**
 * A gate allowing at most `max` tasks at once, with `line` waiting for the next free slot.
 * @example
 * const gate = createConcurrencyGate(4, { maxWaiting: 24, waitMs: 15_000 });
 * const slot = await gate.run(() => task());
 */
export function createConcurrencyGate(max: number, line: GateLine = NO_LINE): ConcurrencyGate {
  let inFlight = 0;
  const waiting: (() => void)[] = [];
  /** A finished task hands its slot to the first in line, or frees it. */
  const release = (): void => {
    const next = waiting.shift();
    if (next === undefined) inFlight -= 1;
    else next();
  };
  /** True once the task holds a slot; false when the line is full or the wait ran out. */
  const acquire = (): Promise<boolean> => {
    if (inFlight < max) {
      inFlight += 1;
      return Promise.resolve(true);
    }
    if (waiting.length >= line.maxWaiting) return Promise.resolve(false);
    return new Promise((resolve) => {
      const granted = (): void => {
        clearTimeout(timer);
        resolve(true);
      };
      const timer = setTimeout(() => {
        waiting.splice(waiting.indexOf(granted), 1);
        resolve(false);
      }, line.waitMs);
      waiting.push(granted);
    });
  };
  return {
    async run(task) {
      if (!(await acquire())) {
        return err(appError('RATE_LIMITED', undefined, 'every model slot is busy'));
      }
      try {
        return ok(await task());
      } finally {
        release();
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
