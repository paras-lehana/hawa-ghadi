/**
 * Tests for services/provenance.ts on a fake clock.
 */
import { describe, expect, it } from 'vitest';
import { RULES_ENGINE, createProvenanceTracker } from '../services/provenance.js';
import { createFakeClock } from './helpers.js';

describe('provenance tracker', () => {
  it('records model, rules and cache steps, and a reason only on an offline answer', () => {
    const clock = createFakeClock();
    const tracker = createProvenanceTracker(clock.now);
    const started = clock.now();
    clock.advance(5);
    tracker.rules('plan-engine', started);
    tracker.model('explain', 'model-a', 12.4);
    tracker.cacheHit(
      { mode: 'gemini', models: ['model-a', 'model-b'], latencyMs: 1, steps: [] },
      clock.now(),
    );
    tracker.fallback('daily_quota');
    expect(tracker.build('gemini')).toEqual({
      mode: 'gemini',
      models: ['model-a', 'model-b'],
      latencyMs: 5,
      steps: [
        { name: 'plan-engine', engine: RULES_ENGINE, ms: 5 },
        { name: 'explain', engine: 'model-a', ms: 12 },
        { name: 'cache-hit', engine: 'cache', ms: 0 },
      ],
    });
    expect(tracker.build('offline').reason).toBe('daily_quota');
  });
});
