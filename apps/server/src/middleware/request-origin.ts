/**
 * Who may call the model-backed routes, and in what format.
 *
 * Responsibility: refuse a browser request that another site started (fetch metadata, or an Origin
 * that is not this host) so a third-party page cannot spend the free-tier model quota through a
 * visitor's browser, and refuse a body that is not JSON before it is parsed. Boundary: a client
 * that sends neither header (curl, the smoke test, supertest) is not a cross-site browser request
 * and passes; the rate limits still apply to it.
 */
import { appError } from '@hawa-ghadi/core';
import type { Request, RequestHandler } from 'express';
import { sendError } from '../http/respond.js';

/** Sec-Fetch-Site values a browser sends for this site's own pages, or for a typed URL. */
const OWN_SITE_FETCHES: ReadonlySet<string> = new Set(['same-origin', 'none']);

/**
 * True when a browser marks the request as started by another site.
 * @example
 * isCrossSite({ fetchSite: 'cross-site', origin: undefined, host: 'hawaghadi.lehana.in' }); // true
 * isCrossSite({ fetchSite: undefined, origin: 'https://hawaghadi.lehana.in', host: 'hawaghadi.lehana.in' }); // false
 */
export function isCrossSite(request: {
  readonly fetchSite: string | undefined;
  readonly origin: string | undefined;
  readonly host: string | undefined;
}): boolean {
  if (request.fetchSite !== undefined) return !OWN_SITE_FETCHES.has(request.fetchSite);
  if (request.origin === undefined) return false;
  return !URL.canParse(request.origin) || new URL(request.origin).host !== request.host;
}

const headersOf = (req: Request) => ({
  fetchSite: req.get('sec-fetch-site'),
  origin: req.get('origin'),
  host: req.get('host'),
});

/**
 * Answers 403 FORBIDDEN to a request another site started.
 * @example
 * router.post('/ai/ask', limiter, requireOwnSite, requireJsonBody, json, handle);
 */
export const requireOwnSite: RequestHandler = (req, res, next) => {
  if (isCrossSite(headersOf(req))) {
    sendError(res, appError('FORBIDDEN', undefined, 'cross-site request'));
    return;
  }
  next();
};

/**
 * Answers 415 UNSUPPORTED_MEDIA_TYPE to a body that is not JSON. A request without a body passes,
 * so the schema reports what is missing.
 * @example
 * router.post('/ai/ask', limiter, requireOwnSite, requireJsonBody, json, handle);
 */
export const requireJsonBody: RequestHandler = (req, res, next) => {
  if (req.is('application/json') === false) {
    sendError(res, appError('UNSUPPORTED_MEDIA_TYPE'));
    return;
  }
  next();
};
