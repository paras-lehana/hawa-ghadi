/**
 * Socket limits for the Node HTTP server.
 *
 * Responsibility: close connections that send headers too slowly, cap how long one request may
 * take and how many headers it may carry, and keep idle keep-alive sockets open a little longer
 * than the proxy in front so the proxy never reuses a socket Node has just closed. Boundary: the
 * request limit is derived from the model timeout, so a slow but valid AI answer is never cut off.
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
 * The limits for a server whose slowest request tries every model once.
 * @example
 * serverLimits({ modelTimeoutMs: 45_000, models: 2 }).requestTimeout; // 105000
 */
export function serverLimits(input: {
  readonly modelTimeoutMs: number;
  readonly models: number;
}): ServerLimits {
  return {
    headersTimeout: HEADERS_TIMEOUT_MS,
    requestTimeout: input.modelTimeoutMs * Math.max(1, input.models) + REQUEST_MARGIN_MS,
    keepAliveTimeout: KEEP_ALIVE_TIMEOUT_MS,
    maxHeadersCount: MAX_HEADERS,
  };
}

/**
 * Applies the limits to a listening server.
 * @example
 * applyServerLimits(app.listen(8080), serverLimits({ modelTimeoutMs: 45_000, models: 2 }));
 */
export function applyServerLimits(server: Server, limits: ServerLimits): Server {
  server.headersTimeout = limits.headersTimeout;
  server.requestTimeout = limits.requestTimeout;
  server.keepAliveTimeout = limits.keepAliveTimeout;
  server.maxHeadersCount = limits.maxHeadersCount;
  return server;
}
