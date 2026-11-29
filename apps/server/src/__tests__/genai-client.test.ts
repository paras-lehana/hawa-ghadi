/**
 * Tests for the model path: genai-client.ts (failover, budgets, timeouts, aborts, offline client),
 * daily-budget.ts, gated-genai.ts and model-json.ts.
 *
 * Responsibility: pin the behaviour the services rely on. Boundary: the model is a scripted
 * caller and the clock is fake, so no network or real time is involved.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createDailyBudget } from '../services/daily-budget.js';
import { failoverOrder, isRetryableStatus, statusOf } from '../services/genai-client.js';
import { createConcurrencyGate, gateModelCalls } from '../services/gated-genai.js';
import {
  type ModelCall,
  createGenAiClient,
  createOfflineGenAiClient,
} from '../services/genai-client.js';
import { cleanModelStrings, dropBlankStrings, parseModelJson } from '../services/model-json.js';
import { TEST_MODELS, createFakeClock, makeClient, statusError } from './helpers.js';

const answerSchema = z.object({ answer: z.string().min(1), note: z.string().min(1).optional() });
const request = { system: 'system', prompt: 'prompt', schema: answerSchema, maxOutputTokens: 100 };

/** A caller that records calls and answers with `script`. */
function scripted(script: (call: ModelCall) => Promise<string | undefined>) {
  const calls: ModelCall[] = [];
  const caller = (call: ModelCall): Promise<string | undefined> => {
    calls.push(call);
    return script(call);
  };
  return { calls, caller };
}

describe('genai client failover', () => {
  it('returns the first model result and its timing', async () => {
    const clock = createFakeClock();
    const model = scripted(() => {
      clock.advance(250);
      return Promise.resolve('{"answer":"yes"}');
    });
    const result = await makeClient(model.caller, clock.now).generateJson(request);
    expect(result).toEqual({
      ok: true,
      value: { value: { answer: 'yes' }, model: 'model-a', ms: 250 },
    });
    expect(model.calls[0]).toMatchObject({
      model: 'model-a',
      system: 'system',
      prompt: 'prompt',
      maxOutputTokens: 100,
    });
  });

  it('fails over on 503/429 in order and remembers the last good model', async () => {
    const model = scripted((call) =>
      call.model === 'model-c'
        ? Promise.resolve('{"answer":"ok"}')
        : Promise.reject(statusError(call.model === 'model-a' ? 503 : 429)),
    );
    const client = makeClient(model.caller);
    const first = await client.generateJson(request);
    expect(first.ok && first.value.model).toBe('model-c');
    await client.generateJson(request);
    expect(model.calls.map((call) => call.model)).toEqual([...TEST_MODELS, 'model-c']);
  });

  it('stops on a key error with reason upstream_error and never leaks the upstream message', async () => {
    const model = scripted(() => Promise.reject(statusError(403)));
    const result = await makeClient(model.caller).generateJson(request);
    expect(model.calls).toHaveLength(1);
    expect(result.ok ? 'ok' : result.error).toMatchObject({
      code: 'UPSTREAM_FAILURE',
      reason: 'upstream_error',
    });
    expect(JSON.stringify(result)).not.toContain('secret');
  });

  it('tries the next model on invalid output, empty replies and unknown errors', async () => {
    const replies: Record<string, () => Promise<string>> = {
      'model-a': () => Promise.resolve('{"wrong":1}'),
      'model-b': () => Promise.resolve('  '),
      'model-c': () => Promise.resolve('```json\n{"answer":"fenced","note":""}\n```'),
    };
    const model = scripted(
      (call) => replies[call.model]?.() ?? Promise.reject(new Error('socket hang up')),
    );
    const result = await makeClient(model.caller).generateJson(request);
    expect(result.ok && result.value.value).toEqual({ answer: 'fenced' });
    const failing = await makeClient(
      scripted(() => Promise.reject(new Error('reset'))).caller,
    ).generateJson(request);
    expect(failing.ok ? 'ok' : failing.error.code).toBe('UPSTREAM_FAILURE');
  });

  it('reports a timeout when a model never answers', async () => {
    const model = scripted(() => new Promise<string>(() => undefined));
    const client = createGenAiClient({
      caller: model.caller,
      models: ['slow'],
      timeoutMs: 20,
      now: Date.now,
      budget: createDailyBudget({ limits: new Map(), now: Date.now }),
    });
    const result = await client.generateJson(request);
    expect(result.ok ? 'ok' : result.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('makes no attempt once the caller has aborted', async () => {
    const model = scripted(() => Promise.reject(statusError(503)));
    const result = await makeClient(model.caller).generateJson({
      ...request,
      signal: AbortSignal.abort(),
    });
    expect(result.ok ? 'ok' : result.error.reason).toBe('upstream_error');
    expect(model.calls).toHaveLength(0);
  });

  it('skips a spent model and reports daily_quota once every model is spent, until Pacific midnight', async () => {
    const clock = createFakeClock(Date.UTC(2026, 10, 19, 7, 0));
    const budget = createDailyBudget({
      limits: new Map(TEST_MODELS.map((model) => [model, 1])),
      now: clock.now,
    });
    const model = scripted((call) =>
      call.model === 'model-a'
        ? Promise.resolve('{"answer":"a"}')
        : Promise.reject(statusError(503)),
    );
    const client = createGenAiClient({
      caller: model.caller,
      models: TEST_MODELS,
      timeoutMs: 1_000,
      now: clock.now,
      budget,
    });
    expect((await client.generateJson(request)).ok).toBe(true);
    expect((await client.generateJson(request)).ok).toBe(false);
    const spent = await client.generateJson(request);
    expect(spent.ok ? 'ok' : spent.error.reason).toBe('daily_quota');
    clock.advance(2 * 60 * 60 * 1_000); // 09:00 UTC = 01:00 in Los Angeles: a new quota day
    expect((await client.generateJson(request)).ok).toBe(true);
    expect(budget.available('unknown-model')).toBe(true);
  });
});

describe('failover helpers and model JSON', () => {
  it('reads a numeric status only, orders the preferred model first and retries transient failures', () => {
    expect([
      statusOf(statusError(429)),
      statusOf(Object.assign(new Error('x'), { status: '429' })),
      statusOf('boom'),
    ]).toEqual([429, undefined, undefined]);
    expect(failoverOrder(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
    expect([429, 503, undefined, 401, 403].map(isRetryableStatus)).toEqual([
      true,
      true,
      true,
      false,
      false,
    ]);
  });

  it('parses fenced JSON, drops blank strings on a second pass and names failures without the text', () => {
    expect(dropBlankStrings({ a: '', b: [' ', 'x'], c: { d: '' } })).toEqual({ b: ['x'], c: {} });
    expect(parseModelJson('{"answer":"x","note":""}', answerSchema)).toEqual({
      ok: true,
      value: { answer: 'x' },
    });
    expect(parseModelJson('{"answer":"","note":"n"}', answerSchema).ok).toBe(false);
    const notJson = parseModelJson('secret words', answerSchema);
    expect(notJson.ok ? '' : notJson.error.internalHint).toBe('model output is not JSON');
    const invalid = parseModelJson('{"answer":3}', answerSchema);
    expect(invalid.ok ? '' : invalid.error.internalHint).toBe(
      'model output failed schema validation',
    );
  });

  it('removes hidden and bidi characters from every string the model returns', () => {
    const hidden = {
      paragraphs: ['Walk at \u{202E}14:00\u{2066}.'],
      nested: { list: ['a\u{200B}b', 3] },
    };
    expect(cleanModelStrings(hidden)).toEqual({
      paragraphs: ['Walk at 14:00.'],
      nested: { list: ['ab', 3] },
    });
    expect(parseModelJson(String.raw`{"answer":"x‮y"}`, answerSchema)).toEqual({
      ok: true,
      value: { answer: 'xy' },
    });
  });
});

describe('offline and gated clients', () => {
  it('fails every offline call with reason not_configured, and the gate leaves it alone', async () => {
    const offline = createOfflineGenAiClient();
    expect([offline.configured, offline.models]).toEqual([false, []]);
    expect(gateModelCalls(offline, createConcurrencyGate(1))).toBe(offline);
    const result = await offline.generateJson(request);
    expect(result.ok ? 'ok' : result.error.reason).toBe('not_configured');
  });

  it('holds a slot only while the model works and answers a full gate with upstream_error', async () => {
    const releases: (() => void)[] = [];
    const model = scripted(
      () => new Promise((resolve) => releases.push(() => resolve('{"answer":"late"}'))),
    );
    const gate = createConcurrencyGate(1);
    const gated = gateModelCalls(makeClient(model.caller), gate);
    const first = gated.generateJson(request);
    const busy = await gated.generateJson(request);
    expect(busy.ok ? 'ok' : [busy.error.code, busy.error.reason]).toEqual([
      'RATE_LIMITED',
      'upstream_error',
    ]);
    expect(gate.inFlight).toBe(1);
    releases.forEach((release) => release());
    expect((await first).ok).toBe(true);
    expect(gate.inFlight).toBe(0);
  });
});
