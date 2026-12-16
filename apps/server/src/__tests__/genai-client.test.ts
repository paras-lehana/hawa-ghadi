/**
 * Tests for services/genai-client.ts: failover order across routes (backup keys, the last resort),
 * retryable statuses, daily budgets, timeouts, aborts and the offline client. The model is a
 * scripted transport and the clock is fake.
 */
import { describe, expect, it } from 'vitest';
import { createDailyBudget } from '../services/daily-budget.js';
import { createConcurrencyGate, gateModelCalls } from '../services/gated-genai.js';
import {
  type ModelCall,
  type ModelCaller,
  type TransportReply,
  createGenAiClient,
  createOfflineGenAiClient,
  isRetryableStatus,
} from '../services/genai-client.js';
import { type ModelRoute, failoverOrder } from '../services/model-call.js';
import { plainRoutes } from '../services/model-routes.js';
import { MINUTE_MS } from '../time.js';
import {
  TEST_MODELS,
  answerRequest,
  createFakeClock,
  gatewayError,
  makeClient,
  modelReply,
} from './helpers.js';

/** A transport that records calls and answers with `script`. */
function scripted(script: ModelCaller) {
  const calls: ModelCall[] = [];
  const caller: ModelCaller = (call) => {
    calls.push(call);
    return script(call);
  };
  return { calls, caller };
}

/** A budget with no limits. */
const unlimited = () => createDailyBudget({ limits: new Map(), now: Date.now });

/** A client over `routes` with no limits. */
const clientOver = (routes: ModelRoute[]) =>
  createGenAiClient({ routes, timeoutMs: 1_000, now: Date.now, budget: unlimited() });

/** A last-resort route for `model` over `call`. */
const lastResort = (model: string, call: ModelCaller): ModelRoute => ({
  id: `${model}@smk`,
  model,
  lastResort: true,
  call,
});

describe('genai client failover', () => {
  it('returns the first model result and its timing', async () => {
    const clock = createFakeClock();
    const model = scripted(() => {
      clock.advance(250);
      return modelReply('{"answer":"yes"}');
    });
    const result = await makeClient(model.caller, clock.now).generateJson(answerRequest);
    expect(result).toEqual({
      ok: true,
      value: { value: { answer: 'yes' }, model: 'model-a', route: 'model-a', ms: 250 },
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
        ? modelReply('{"answer":"ok"}')
        : gatewayError(call.model === 'model-a' ? 503 : 429),
    );
    const client = makeClient(model.caller);
    const first = await client.generateJson(answerRequest);
    expect(first.ok && first.value.model).toBe('model-c');
    await client.generateJson(answerRequest);
    expect(model.calls.map((call) => call.model)).toEqual([...TEST_MODELS, 'model-c']);
  });

  it('moves past a refused key to the backup key and never leaks the upstream message', async () => {
    const refused = scripted(() => gatewayError(403));
    const backup = scripted(() => modelReply('{"answer":"backup key"}'));
    const routes = [...plainRoutes(['m'], refused.caller), ...plainRoutes(['m'], backup.caller, 1)];
    const client = clientOver(routes);
    const result = await client.generateJson(answerRequest);
    expect(result.ok && [result.value.model, result.value.route]).toEqual(['m', 'm#2']);
    const failing = await makeClient(refused.caller).generateJson(answerRequest);
    expect(failing.ok ? 'ok' : failing.error).toMatchObject({
      code: 'UPSTREAM_FAILURE',
      reason: 'upstream_error',
      internalHint: 'model-c: status 403',
    });
  });

  it('asks the last resort only after every free route, and never prefers it', async () => {
    const free = scripted(() => gatewayError(503));
    const last = scripted(() => modelReply('{"answer":"last resort"}'));
    const routes = [...plainRoutes(['a', 'b'], free.caller), lastResort('a', last.caller)];
    const client = clientOver(routes);
    const first = await client.generateJson(answerRequest);
    expect(first.ok && [first.value.model, first.value.route]).toEqual(['a', 'a@smk']);
    await client.generateJson(answerRequest);
    expect(free.calls.map((call) => call.model)).toEqual(['a', 'b', 'a', 'b']);
    expect([client.models, last.calls.length]).toEqual([['a', 'b'], 2]);
  });

  it('tries the next model on invalid output, empty replies and unknown errors', async () => {
    const replies: Record<string, () => Promise<TransportReply>> = {
      'model-a': () => modelReply('{"wrong":1}'),
      'model-b': () => modelReply('  '),
      'model-c': () => modelReply('```json\n{"answer":"fenced","note":""}\n```'),
    };
    const model = scripted(
      (call) => replies[call.model]?.() ?? Promise.reject(new Error('socket hang up')),
    );
    const result = await makeClient(model.caller).generateJson(answerRequest);
    expect(result.ok && result.value.value).toEqual({ answer: 'fenced' });
    const failing = await makeClient(
      scripted(() => Promise.reject(new Error('reset'))).caller,
    ).generateJson(answerRequest);
    expect(failing.ok ? 'ok' : failing.error.code).toBe('UPSTREAM_FAILURE');
  });

  it('reports a timeout when a model never answers', async () => {
    const model = scripted(() => new Promise<TransportReply>(() => undefined));
    const client = createGenAiClient({
      routes: plainRoutes(['slow'], model.caller),
      timeoutMs: 20,
      now: Date.now,
      budget: unlimited(),
    });
    const result = await client.generateJson(answerRequest);
    expect(result.ok ? 'ok' : result.error.code).toBe('UPSTREAM_TIMEOUT');
  });

  it('makes no attempt once the caller has aborted', async () => {
    const model = scripted(() => gatewayError(503));
    const result = await makeClient(model.caller).generateJson({
      ...answerRequest,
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
      call.model === 'model-a' ? modelReply('{"answer":"a"}') : gatewayError(503),
    );
    const client = createGenAiClient({
      routes: plainRoutes(TEST_MODELS, model.caller),
      timeoutMs: 1_000,
      now: clock.now,
      budget,
    });
    expect((await client.generateJson(answerRequest)).ok).toBe(true);
    expect((await client.generateJson(answerRequest)).ok).toBe(false);
    const spent = await client.generateJson(answerRequest);
    expect(spent.ok ? 'ok' : spent.error.reason).toBe('daily_quota');
    clock.advance(2 * 60 * MINUTE_MS); // 09:00 UTC = 01:00 in Los Angeles: a new quota day
    expect((await client.generateJson(answerRequest)).ok).toBe(true);
    expect(budget.available('unknown-model')).toBe(true);
  });
});

describe('genai client retry rounds', () => {
  it('comes back for a second round when every model was briefly overloaded', async () => {
    let failures = TEST_MODELS.length;
    const model = scripted(() => {
      failures -= 1;
      return failures >= 0 ? gatewayError(503) : modelReply('{"answer":"second round"}');
    });
    const result = await makeClient(model.caller).generateJson(answerRequest);
    expect(result.ok && result.value).toMatchObject({ value: { answer: 'second round' } });
    expect(model.calls.map((call) => call.model)).toEqual([...TEST_MODELS, 'model-a']);
  });

  it('stops after its rounds, and a later round waits its pause unless the caller leaves', async () => {
    const model = scripted(() => gatewayError(503));
    const failing = await makeClient(model.caller).generateJson(answerRequest);
    expect(failing.ok ? 'ok' : failing.error.reason).toBe('upstream_error');
    expect(model.calls).toHaveLength(TEST_MODELS.length * 3);
    const leaving = new AbortController();
    const slow = scripted(() => {
      leaving.abort();
      return gatewayError(503);
    });
    const client = createGenAiClient({
      routes: plainRoutes(['only'], slow.caller),
      timeoutMs: 10_000,
      now: Date.now,
      budget: unlimited(),
      roundPauseMs: 5_000,
    });
    const startedAt = Date.now();
    await client.generateJson({ ...answerRequest, signal: leaving.signal });
    expect([slow.calls.length, Date.now() - startedAt < 1_000]).toEqual([1, true]);
  });

  it('skips a round whose pause would outlast the generation', async () => {
    const model = scripted(() => gatewayError(503));
    const client = createGenAiClient({
      routes: plainRoutes(['only'], model.caller),
      timeoutMs: 100,
      now: Date.now,
      budget: unlimited(),
      roundPauseMs: 500,
    });
    const startedAt = Date.now();
    expect((await client.generateJson(answerRequest)).ok).toBe(false);
    expect([model.calls.length, Date.now() - startedAt < 400]).toEqual([1, true]);
  });
});

describe('failover helpers', () => {
  it('orders the preferred free route first, the last resort last, and retries key errors', () => {
    const call = scripted(() => gatewayError(503)).caller;
    const routes = [...plainRoutes(['a', 'b', 'c'], call), lastResort('z', call)];
    const ids = (preferred: string) => failoverOrder(routes, preferred).map((route) => route.id);
    expect(ids('c')).toEqual(['c', 'a', 'b', 'z@smk']);
    expect(ids('z@smk')).toEqual(['a', 'b', 'c', 'z@smk']);
    const statuses = [429, 503, undefined, 401, 403, 405];
    expect(statuses.map(isRetryableStatus)).toEqual([true, true, true, true, true, false]);
  });
});

describe('offline client', () => {
  it('fails every offline call with reason not_configured, and the gate leaves it alone', async () => {
    const offline = createOfflineGenAiClient();
    expect([offline.configured, offline.models]).toEqual([false, []]);
    expect(gateModelCalls(offline, createConcurrencyGate(1))).toBe(offline);
    const result = await offline.generateJson(answerRequest);
    expect(result.ok ? 'ok' : result.error.reason).toBe('not_configured');
  });
});
