/**
 * Model routes: every way this app can reach a model, in the order the client tries them.
 *
 * Responsibility: one route per free-tier key and model (this app's own key first, then the backup
 * keys from other no-billing projects), each through llm-service with a direct call to Google's
 * endpoint when the gateway itself refuses or is down; then, when configured, the gateway's
 * server-key endpoint as the last resort; and each route's daily cap. Boundary: wiring only; the
 * client (genai-client.ts) orders and retries, the transports make the calls.
 */
import { DEFAULT_DAILY_LIMIT, type LlmServiceConfig } from '../llm-config.js';
import { createDirectGeminiCaller } from './gemini-direct-caller.js';
import { createLlmServiceCaller, createServerKeyCaller } from './llm-service-caller.js';
import type { ModelCaller, ModelRoute, TransportReply } from './model-call.js';

/**
 * Statuses the gateway answers for itself: its own key check (401/403), a missing route (404), a
 * request it cannot read (422), its per-client rate limit (429) and its own faults (500/503/504).
 * A model's failure comes back from the gateway as 502, so that one moves on to the next route.
 */
const GATEWAY_REFUSALS: ReadonlySet<number> = new Set([401, 403, 404, 422, 429, 500, 503, 504]);

/**
 * A caller that asks the gateway and, when the gateway itself refuses or cannot be reached, makes
 * the same call directly. An abort (the attempt's timeout or a client that left) is never retried.
 * @example
 * const call = withDirectFallback(gatewayCaller, directCaller);
 */
export function withDirectFallback(gateway: ModelCaller, direct: ModelCaller): ModelCaller {
  return async (call) => {
    let reply: TransportReply;
    try {
      reply = await gateway(call);
    } catch (error) {
      if (call.signal.aborted) throw error;
      return direct(call);
    }
    const refused = !reply.ok && GATEWAY_REFUSALS.has(reply.error.status);
    return refused && !call.signal.aborted ? direct(call) : reply;
  };
}

/**
 * One free route per model over one caller; key 1's ids are the bare model names.
 * @example
 * plainRoutes(['m'], caller, 1)[0]?.id; // 'm#2'
 */
export function plainRoutes(
  models: readonly string[],
  call: ModelCaller,
  keyIndex = 0,
): ModelRoute[] {
  const suffix = keyIndex === 0 ? '' : `#${keyIndex + 1}`;
  return models.map((model) => ({ id: `${model}${suffix}`, model, lastResort: false, call }));
}

/** The caller for one free-tier key: the gateway, and Google directly when the gateway refuses. */
function keyCaller(llm: LlmServiceConfig, upstreamKey: string, fetchFn: typeof fetch): ModelCaller {
  const gateway = createLlmServiceCaller({ ...llm, upstreamKey, fetch: fetchFn });
  if (!llm.directFallback) return gateway;
  const direct = createDirectGeminiCaller({
    upstreamUrl: llm.upstreamUrl,
    upstreamKey,
    fetch: fetchFn,
  });
  return withDirectFallback(gateway, direct);
}

/**
 * Every route, in order: each key's models, then the last resort's models.
 * @example
 * buildModelRoutes(llm, fetch).map((route) => route.id); // ['m1', 'm2', 'm1#2', 'm2#2', 'm1@parse-ai']
 */
export function buildModelRoutes(llm: LlmServiceConfig, fetchFn: typeof fetch): ModelRoute[] {
  const keys = [llm.upstreamKey, ...llm.backupKeys];
  const free = keys.flatMap((key, i) => plainRoutes(llm.models, keyCaller(llm, key, fetchFn), i));
  const last = llm.lastResort;
  if (last === undefined) return free;
  const call = createServerKeyCaller({ ...llm, endpoint: last.endpoint, fetch: fetchFn });
  const lastRoutes = last.models.map((model) => ({
    id: `${model}@${last.endpoint}`,
    model,
    lastResort: true,
    call,
  }));
  return [...free, ...lastRoutes];
}

/**
 * Each route's daily cap: a free route keeps its model's (every key is its own Google project with
 * its own quota); a last-resort route gets the last resort's cap.
 * @example
 * routeLimits(llm, routes).get('m1#2'); // the same as 'm1'
 */
export function routeLimits(
  llm: LlmServiceConfig,
  routes: readonly ModelRoute[],
): ReadonlyMap<string, number> {
  const lastCap = llm.lastResort?.dailyLimit ?? DEFAULT_DAILY_LIMIT;
  return new Map(
    routes.map((route) => [
      route.id,
      route.lastResort ? lastCap : (llm.dailyLimits.get(route.model) ?? DEFAULT_DAILY_LIMIT),
    ]),
  );
}
