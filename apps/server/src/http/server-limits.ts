/**
 * Socket limits for the Node HTTP server. Slow headers, header floods and endless requests are cut
 * off, but the request limit is derived from the AI request budget, so a slow but valid AI answer
 * never is.
 */
import type { Server } from 'node:http';

/** A client gets ten seconds to send its request headers. */
const HEADERS_TIMEOUT_MS = 10_000;
/** Longer than common proxy idle timeouts (60 s), so the proxy closes idle sockets first. */
const KEEP_ALIVE_TIMEOUT_MS = 65_000;
/** Browsers send about 20 headers; 64 leaves room for proxies without allowing a header flood. */
const MAX_HEADERS = 64;
/** Room for building the plan and the response after the model attempts. */
const REQUEST_MARGIN_MS = 15_000;

export interface ServerLimits {
  readonly headersTimeout: number;
  readonly requestTimeout: number;
  readonly keepAliveTimeout: number;
  readonly maxHeadersCount: number;
}

/**
 * The limits for a server whose slowest request spends its whole AI budget (services/service-kit.ts:
 * the wait for a model slot, every retry round and the second try).
 * @example
 * serverLimits({ aiRequestMs: 75_000 }).requestTimeout; // 90000
 */
export function serverLimits(input: { readonly aiRequestMs: number }): ServerLimits {
  return {
    headersTimeout: HEADERS_TIMEOUT_MS,
    requestTimeout: input.aiRequestMs + REQUEST_MARGIN_MS,
    keepAliveTimeout: KEEP_ALIVE_TIMEOUT_MS,
    maxHeadersCount: MAX_HEADERS,
  };
}

/**
 * Applies the limits to a listening server.
 * @example
 * applyServerLimits(app.listen(8080), serverLimits({ aiRequestMs: 75_000 }));
 */
export function applyServerLimits(server: Server, limits: ServerLimits): Server {
  server.headersTimeout = limits.headersTimeout;
  server.requestTimeout = limits.requestTimeout;
  server.keepAliveTimeout = limits.keepAliveTimeout;
  server.maxHeadersCount = limits.maxHeadersCount;
  return server;
}
