/**
 * llm-service transports: one model call as a JSON-mode chat request to the owner's gateway.
 *
 * Responsibility: POST each {@link ModelCall} to the gateway's `/byok` route, which relays it to the
 * Gemini API's free tier with the key this app sends, or to a server-key `/smk/<endpoint>` route
 * (the last resort), whose key never leaves the gateway. Boundary: no retries, timeouts or parsing
 * (genai-client.ts); a failure carries only the status, never a key or body. Prompts stay far below
 * the gateway's 32,000 characters per message, so none is cut.
 */
import type { LlmServiceConfig } from '../llm-config.js';
import { TEMPERATURE, chatMessages, postChat, withoutTrailingSlash } from './chat-transport.js';
import type { ModelCall, ModelCaller } from './model-call.js';

/** The gateway's address, both keys (the internal key goes in a header, the model key in the body) and the fetch to use. */
export type LlmServiceOptions = Pick<
  LlmServiceConfig,
  'url' | 'internalKey' | 'upstreamUrl' | 'upstreamKey' | 'ref'
> & { readonly fetch: typeof fetch };

/** The gateway's address and internal key, a server-key endpoint name and the fetch to use. */
export type ServerKeyOptions = Pick<LlmServiceConfig, 'url' | 'internalKey' | 'ref'> & {
  readonly endpoint: string;
  readonly fetch: typeof fetch;
};

/** The body fields every gateway route reads: the chat, model, usage ref and JSON mode. */
function gatewayBody(call: ModelCall, ref: string) {
  return {
    messages: chatMessages(call),
    model: call.model,
    ref,
    temperature: TEMPERATURE,
    max_tokens: call.maxOutputTokens,
    json_mode: true,
  };
}

/**
 * A {@link ModelCaller} backed by llm-service. `provider: custom` with an explicit base URL fails
 * honestly instead of falling back to a paid model, so nothing is ever billed; `json_mode` asks
 * for JSON, and the JSON Schema itself travels in the system instruction core builds.
 * @example
 * const caller = createLlmServiceCaller({ url, internalKey, upstreamUrl, upstreamKey, ref: 'hawa-ghadi', fetch });
 */
export function createLlmServiceCaller(options: LlmServiceOptions): ModelCaller {
  const endpoint = `${withoutTrailingSlash(options.url)}/byok`;
  const headers = { 'X-Internal-Key': options.internalKey };
  return (call: ModelCall) =>
    postChat(
      options.fetch,
      endpoint,
      headers,
      {
        ...gatewayBody(call, options.ref),
        api_key: options.upstreamKey,
        provider: 'custom',
        base_url: options.upstreamUrl,
      },
      call.signal,
    );
}

/**
 * A {@link ModelCaller} for one of the gateway's server-key endpoints: the gateway holds that key
 * and its provider (Gemini on Vertex AI for the last resort), so this app never sees either.
 * @example
 * const caller = createServerKeyCaller({ url, internalKey, ref: 'hawa-ghadi', endpoint: 'parse-ai', fetch });
 */
export function createServerKeyCaller(options: ServerKeyOptions): ModelCaller {
  const endpoint = `${withoutTrailingSlash(options.url)}/smk/${encodeURIComponent(options.endpoint)}`;
  const headers = { 'X-Internal-Key': options.internalKey };
  return (call: ModelCall) =>
    postChat(options.fetch, endpoint, headers, gatewayBody(call, options.ref), call.signal);
}
