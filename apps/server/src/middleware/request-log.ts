/**
 * Request ids and request logging — one id and one structured line per request.
 *
 * Responsibility: keep a caller's `X-Request-Id` when it is a short safe token (so a report can be
 * matched to a log line), else mint one; log id, method, route pattern, status, latency and whether
 * the client came through Cloudflare. Boundary: never logs bodies, query strings (a place search or
 * coordinates), raw paths or IP addresses; an unsafe inbound id is replaced, never echoed.
 */
import type { Request, RequestHandler } from 'express';
import { clientKey } from '../http/client-key.js';
import type { Logger } from '../logger.js';

const REQUEST_ID_HEADER = 'X-Request-Id';
/** Letters, digits and hyphens, 1–64 long: a UUID fits; CR/LF, quotes and spaces never do. */
const SAFE_REQUEST_ID = /^[A-Za-z0-9-]{1,64}$/;

/** Pattern of the matched route, or a fixed label for static files and fallbacks. */
function routePattern(req: Request): string {
  const route: unknown = req.route;
  if (typeof route === 'object' && route !== null && 'path' in route) {
    return `${req.baseUrl}${String(route.path)}`;
  }
  return req.path.startsWith('/api') ? '/api/*' : 'static';
}

/**
 * The request-id and request-log middleware (registered first).
 * @example
 * app.use(createRequestLog(logger, Date.now, randomUUID));
 */
export function createRequestLog(
  logger: Logger,
  now: () => number,
  newId: () => string,
): RequestHandler {
  return (req, res, next) => {
    const startedAt = now();
    const inbound = req.get(REQUEST_ID_HEADER);
    const requestId = inbound !== undefined && SAFE_REQUEST_ID.test(inbound) ? inbound : newId();
    res.setHeader(REQUEST_ID_HEADER, requestId);
    res.on('finish', () => {
      const status = res.statusCode;
      logger.log(status >= 500 ? 'ERROR' : status >= 400 ? 'WARNING' : 'INFO', 'request', {
        requestId,
        method: req.method,
        route: routePattern(req),
        status,
        latencyMs: now() - startedAt,
        clientSource: clientKey(req.ip, req.get('cf-connecting-ip')).source,
      });
    });
    next();
  };
}
