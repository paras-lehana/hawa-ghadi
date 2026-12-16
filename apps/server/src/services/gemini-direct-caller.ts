/**
 * Direct Gemini API transport: the same call sent straight to Google's OpenAI-compatible endpoint.
 *
 * Responsibility: reach the Gemini API free tier without the gateway, used only when the gateway
 * itself refuses or cannot be reached (model-routes.ts), so one gateway outage never silences the
 * AI. Boundary: the URL is the allow-listed Gemini endpoint (llm-config.ts), the key travels in the
 * Authorization header, and only the status leaves on an error.
 */
import type { LlmServiceConfig } from '../llm-config.js';
import { TEMPERATURE, chatMessages, postChat, withoutTrailingSlash } from './chat-transport.js';
import type { ModelCall, ModelCaller } from './model-call.js';

/** The Gemini endpoint, one free-tier key and the fetch to use. */
export type DirectGeminiOptions = Pick<LlmServiceConfig, 'upstreamUrl' | 'upstreamKey'> & {
  readonly fetch: typeof fetch;
};

/**
 * A {@link ModelCaller} that asks Google's endpoint directly, in JSON mode.
 * @example
 * const direct = createDirectGeminiCaller({ upstreamUrl, upstreamKey, fetch });
 */
export function createDirectGeminiCaller(options: DirectGeminiOptions): ModelCaller {
  const endpoint = `${withoutTrailingSlash(options.upstreamUrl)}/chat/completions`;
  const headers = { Authorization: `Bearer ${options.upstreamKey}` };
  return (call: ModelCall) =>
    postChat(
      options.fetch,
      endpoint,
      headers,
      {
        model: call.model,
        messages: chatMessages(call),
        temperature: TEMPERATURE,
        max_tokens: call.maxOutputTokens,
        response_format: { type: 'json_object' },
      },
      call.signal,
    );
}
