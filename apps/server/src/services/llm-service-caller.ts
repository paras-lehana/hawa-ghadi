/**
 * llm-service transport: one model call as a JSON-mode chat request to the owner's gateway.
 *
 * Responsibility: POST each {@link ModelCall} to the gateway's `/byok` route, which relays it to the
 * Gemini API's free tier, and return the reply text or the HTTP status. Boundary: no retries,
 * timeouts or parsing (genai-client.ts); a failure carries only the status, never a key or body.
 * Prompts stay far below the gateway's 32,000 characters per message, so none is cut.
 */
import { err, ok } from '@hawa-ghadi/core';
import { z } from 'zod';
import type { LlmServiceConfig } from '../llm-config.js';
import type { ModelCall, ModelCaller } from './genai-client.js';

/** Low temperature: explanations and readings should be faithful, not creative. */
const TEMPERATURE = 0.2;

/** The gateway's address, both keys (the internal key goes in a header, the model key in the body) and the fetch to use. */
export type LlmServiceOptions = Pick<
  LlmServiceConfig,
  'url' | 'internalKey' | 'upstreamUrl' | 'upstreamKey' | 'ref'
> & { readonly fetch: typeof fetch };

/** The part of an OpenAI-style completion this app reads: the first choice's text. */
const completionSchema = z.object({
  choices: z.tuple([z.object({ message: z.object({ content: z.string() }) })]).rest(z.unknown()),
});

/** Reply text from an OpenAI-style completion, or `undefined` when there is none. */
function replyText(body: unknown): string | undefined {
  const parsed = completionSchema.safeParse(body);
  return parsed.success ? parsed.data.choices[0].message.content : undefined;
}

/**
 * A {@link ModelCaller} backed by llm-service. `provider: custom` with an explicit base URL fails
 * honestly instead of falling back to a paid model, so nothing is ever billed; `json_mode` asks
 * for JSON, and the JSON Schema itself travels in the system instruction core builds.
 * @example
 * const caller = createLlmServiceCaller({ url, internalKey, upstreamUrl, upstreamKey, ref: 'hawa-ghadi', fetch });
 */
export function createLlmServiceCaller(options: LlmServiceOptions): ModelCaller {
  const endpoint = `${options.url.replace(/\/+$/, '')}/byok`;
  return async (call: ModelCall) => {
    const response = await options.fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Key': options.internalKey },
      body: JSON.stringify({
        messages: [
          { role: 'system', content: call.system },
          { role: 'user', content: call.prompt },
        ],
        api_key: options.upstreamKey,
        provider: 'custom',
        base_url: options.upstreamUrl,
        model: call.model,
        ref: options.ref,
        temperature: TEMPERATURE,
        max_tokens: call.maxOutputTokens,
        json_mode: true,
      }),
      signal: call.signal,
      // The request carries the gateway key and the model key: never let a redirect take them elsewhere.
      redirect: 'error',
    });
    // Only the status leaves this function; genai-client.ts decides whether to fail over.
    if (!response.ok) return err({ status: response.status });
    return ok(replyText(await response.json()));
  };
}
