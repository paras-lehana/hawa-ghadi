/**
 * Chat transport: one OpenAI-style chat request, shared by every caller.
 *
 * Responsibility: build the two chat messages of a {@link ModelCall}, POST a JSON body and return
 * the first choice's text, or only the HTTP status on an error. Boundary: no retries, timeouts or
 * parsing (genai-client.ts); an error body is never read, since it may echo a key.
 */
import { err, ok } from '@hawa-ghadi/core';
import { z } from 'zod';
import type { ModelCall, TransportReply } from './model-call.js';

/** Low temperature: explanations and readings should be faithful, not creative. */
export const TEMPERATURE = 0.2;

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
 * The call's system instruction and user prompt as chat messages.
 * @example
 * chatMessages(call)[0]?.role; // 'system'
 */
export function chatMessages(call: ModelCall): { role: 'system' | 'user'; content: string }[] {
  return [
    { role: 'system', content: call.system },
    { role: 'user', content: call.prompt },
  ];
}

/** A base URL without its trailing slashes, ready for a path. */
export function withoutTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/**
 * POSTs `body` to `url` and returns the reply text, or only the status on an HTTP error.
 * @example
 * await postChat(fetch, 'http://llm-service:8095/byok', headers, body, signal);
 */
export async function postChat(
  fetchFn: typeof fetch,
  url: string,
  headers: Readonly<Record<string, string>>,
  body: object,
  signal: AbortSignal,
): Promise<TransportReply> {
  const response = await fetchFn(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
    signal,
    // The request carries keys: never let a redirect take them elsewhere.
    redirect: 'error',
  });
  if (!response.ok) return err({ status: response.status });
  return ok(replyText(await response.json()));
}
