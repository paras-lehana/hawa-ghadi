/**
 * Tests for services/model-routes.ts and its transports: the route order (own key, backup keys,
 * last resort), the direct call to Google only when the gateway itself refuses or is down, the
 * server-key request that carries no model key, and each route's daily cap. The fetch is fake and
 * records every request.
 */
import { err, ok } from '@hawa-ghadi/core';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import type { LlmServiceConfig } from '../llm-config.js';
import type { ModelCall } from '../services/model-call.js';
import { buildModelRoutes, routeLimits, withDirectFallback } from '../services/model-routes.js';
import { SECRETS, json, makeConfig } from './helpers.js';

const GOOGLE = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
const REPLY = { choices: [{ message: { content: '{"answer":"ok"}' } }] };

/** The test config's gateway with two backup keys and a last resort. */
function llmConfig(overrides: Partial<LlmServiceConfig> = {}): LlmServiceConfig {
  const base = makeConfig().llmService;
  if (base === undefined) throw new Error('the test config has a gateway');
  return {
    ...base,
    models: ['m1', 'm2'],
    dailyLimits: new Map([['m1', 7]]),
    backupKeys: ['backup-key-2', 'backup-key-3'],
    lastResort: { endpoint: 'parse-ai', models: ['v1'], dailyLimit: 5 },
    ...overrides,
  };
}

/** A fetch that records each request and answers the gateway with `gateway`, Google with 200. */
function recordingFetch(gateway: () => Promise<Response>) {
  const sent: { url: string; headers: Headers; body: Record<string, unknown> }[] = [];
  const fetchFn: typeof fetch = (input, init) => {
    const url = String(input);
    const body = z.record(z.string(), z.unknown()).parse(JSON.parse(String(init?.body)));
    sent.push({ url, headers: new Headers(init?.headers), body });
    return url === GOOGLE ? json(REPLY) : gateway();
  };
  return { sent, fetchFn };
}

const call: ModelCall = {
  model: 'm1',
  system: 'sys',
  prompt: 'hello',
  maxOutputTokens: 64,
  signal: AbortSignal.timeout(1_000),
};

describe('model routes', () => {
  it('orders each key’s models, then the last resort, with the caps of each route', () => {
    const llm = llmConfig();
    const routes = buildModelRoutes(llm, recordingFetch(() => json(REPLY)).fetchFn);
    expect(routes.map((route) => [route.id, route.model, route.lastResort])).toEqual([
      ['m1', 'm1', false],
      ['m2', 'm2', false],
      ['m1#2', 'm1', false],
      ['m2#2', 'm2', false],
      ['m1#3', 'm1', false],
      ['m2#3', 'm2', false],
      ['v1@parse-ai', 'v1', true],
    ]);
    const limits = routeLimits(llm, routes);
    expect([limits.get('m1#3'), limits.get('m2'), limits.get('v1@parse-ai')]).toEqual([7, 450, 5]);
    expect(buildModelRoutes(llmConfig({ lastResort: undefined }), fetch)).toHaveLength(6);
  });

  it('asks the gateway with each route’s own key and never calls Google while it answers', async () => {
    const { sent, fetchFn } = recordingFetch(() => json(REPLY));
    const routes = buildModelRoutes(llmConfig(), fetchFn);
    for (const route of routes) await route.call({ ...call, model: route.model });
    expect(sent.map((request) => request.url.replace(/^http:\/\/llm-service:8095/, ''))).toEqual([
      ...Array<string>(6).fill('/byok'),
      '/smk/parse-ai',
    ]);
    const keys = sent.map((request) => request.body['api_key']);
    expect(keys).toEqual([
      ...[SECRETS.upstreamKey, SECRETS.upstreamKey],
      ...['backup-key-2', 'backup-key-2', 'backup-key-3', 'backup-key-3'],
      undefined,
    ]);
    expect(sent.at(-1)?.body).toMatchObject({ model: 'v1', json_mode: true, ref: 'hawa-ghadi' });
  });

  it('goes straight to Google with the same key when the gateway refuses or is down', async () => {
    for (const gateway of [
      () => json({}, 429),
      () => json({}, 401),
      () => Promise.reject(new Error('down')),
    ]) {
      const { sent, fetchFn } = recordingFetch(gateway);
      const [route] = buildModelRoutes(llmConfig(), fetchFn);
      expect(await route?.call(call)).toEqual(ok('{"answer":"ok"}'));
      expect(sent.map((request) => request.url).at(-1)).toBe(GOOGLE);
      expect(sent.at(-1)?.headers.get('authorization')).toBe(`Bearer ${SECRETS.upstreamKey}`);
      expect(sent.at(-1)?.body).toMatchObject({
        model: 'm1',
        response_format: { type: 'json_object' },
      });
    }
  });

  it('leaves a model failure (502), an abort and a switched-off direct path to the next route', async () => {
    const failing = recordingFetch(() => json({ detail: 'secret' }, 502));
    const [route] = buildModelRoutes(llmConfig(), failing.fetchFn);
    expect(await route?.call(call)).toEqual(err({ status: 502 }));
    const off = recordingFetch(() => json({}, 429));
    const [offRoute] = buildModelRoutes(llmConfig({ directFallback: false }), off.fetchFn);
    expect(await offRoute?.call(call)).toEqual(err({ status: 429 }));
    const aborted = withDirectFallback(
      () => Promise.reject(new Error('aborted')),
      () => Promise.resolve(ok('never')),
    );
    await expect(aborted({ ...call, signal: AbortSignal.abort() })).rejects.toThrow('aborted');
    expect([...failing.sent, ...off.sent].every((request) => request.url !== GOOGLE)).toBe(true);
  });
});
