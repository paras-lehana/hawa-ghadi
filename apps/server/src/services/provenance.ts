/**
 * Provenance tracking for one request.
 *
 * Responsibility: record which engine handled each step (a named model, the rules or the cache)
 * and how long it took, plus why the offline twin answered, so every AI response shows how it was
 * produced. Boundary: timing and engine names only — never content.
 */
import {
  CACHE_ENGINE,
  type EngineMode,
  type OfflineReason,
  type Provenance,
} from '@hawa-ghadi/core';

/** Engine label for deterministic steps (plan, guards, offline twins). */
export const RULES_ENGINE = 'rules';

export interface ProvenanceTracker {
  /** A step handled by a named model (also listed under `models`). */
  model(name: string, model: string, ms: number): void;
  /** A deterministic step, timed from `startedAt`. */
  rules(name: string, startedAt: number): void;
  /** A cache hit: the cached answer's models, plus the lookup as a step. */
  cacheHit(cached: Provenance, startedAt: number): void;
  /** Why no model answered (daily quota, upstream error or not configured). */
  fallback(reason: OfflineReason): void;
  /** The provenance; `reason` only on an offline answer after a recorded fallback. */
  build(mode: EngineMode): Provenance;
}

/**
 * A tracker whose total latency is measured from creation.
 * @example
 * const tracker = createProvenanceTracker(Date.now); tracker.build('offline');
 */
export function createProvenanceTracker(now: () => number): ProvenanceTracker {
  const startedAt = now();
  const steps: Provenance['steps'][number][] = [];
  const models: string[] = [];
  let reason: OfflineReason | undefined;
  const ms = (value: number): number => Math.max(0, Math.round(value));
  const addModels = (names: readonly string[]): void => {
    models.push(...names.filter((name) => !models.includes(name)));
  };
  return {
    model(name, model, took) {
      steps.push({ name, engine: model, ms: ms(took) });
      addModels([model]);
    },
    rules(name, from) {
      steps.push({ name, engine: RULES_ENGINE, ms: ms(now() - from) });
    },
    cacheHit(cached, from) {
      addModels(cached.models);
      steps.push({ name: 'cache-hit', engine: CACHE_ENGINE, ms: ms(now() - from) });
    },
    fallback(why) {
      reason = why;
    },
    build(mode) {
      // A model answer never carries a reason, even if an earlier step fell back.
      const why = mode === 'offline' && reason !== undefined ? { reason } : {};
      return {
        mode,
        ...why,
        models: [...models],
        latencyMs: ms(now() - startedAt),
        steps: [...steps],
      };
    },
  };
}
