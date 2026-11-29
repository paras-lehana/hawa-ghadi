/**
 * Tests for services/llm-service-caller.ts: the /byok request the gateway receives (custom
 * provider, JSON mode, this app's usage ref) and that only a status ever comes back from an HTTP
 * error. The fetch is fake.
 */
import { err, ok } from '@hawa-ghadi/core';
import { describe, expect, it } from 'vitest';
import type { ModelCall } from '../services/genai-client.js';
import { createLlmServiceCaller } from '../services/llm-service-caller.js';
import { SECRETS, json } from './helpers.js';

describe('llm-service caller', () => {
  const call: ModelCall = {
    model: 'm',
    system: 'sys',
    prompt: 'hello',
    maxOutputTokens: 64,
    signal: AbortSignal.timeout(1_000),
  };
  const options = {
    url: 'http://llm-service:8095/',
    internalKey: SECRETS.internalKey,
    upstreamUrl: 'https://u.example',
    upstreamKey: SECRETS.upstreamKey,
    ref: 'hawa-ghadi',
  };

  it('posts an OpenAI-style JSON-mode request to /byok with the custom provider and returns the reply', async () => {
    const sent: { url: string; init: RequestInit | undefined }[] = [];
    const caller = createLlmServiceCaller({
      ...options,
      fetch: (input, init) => {
        sent.push({ url: String(input), init });
        return json({ choices: [{ message: { content: '{"a":1}' } }] });
      },
    });
    expect(await caller(call)).toEqual(ok('{"a":1}'));
    const body: unknown = JSON.parse(String(sent[0]?.init?.body));
    expect(sent[0]?.url).toBe('http://llm-service:8095/byok');
    expect(body).toMatchObject({
      provider: 'custom',
      model: 'm',
      ref: 'hawa-ghadi',
      json_mode: true,
      max_tokens: 64,
    });
    expect(body).toMatchObject({
      messages: [
        { role: 'system', content: 'sys' },
        { role: 'user', content: 'hello' },
      ],
    });
  });

  it('returns only the status on an HTTP error and reads a missing reply as undefined', async () => {
    const failing = createLlmServiceCaller({
      ...options,
      fetch: () => json({ detail: 'secret' }, 429),
    });
    expect(await failing(call)).toEqual(err({ status: 429 }));
    for (const reply of [
      {},
      { choices: [] },
      { choices: [{ message: { content: 7 } }] },
      { choices: [{}] },
    ]) {
      expect(await createLlmServiceCaller({ ...options, fetch: () => json(reply) })(call)).toEqual(
        ok(undefined),
      );
    }
  });
});
