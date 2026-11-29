/**
 * Express application: the API and the static web on one origin, fully dependency-injected.
 *
 * Responsibility: put request ids and logging, security headers, compression, rate limits, the API
 * routes, the media folder, static serving and the error envelope in the right order around the
 * services.
 * Boundary: no listening, env reads, real clock, network or random ids (index.ts supplies those), so
 * tests build the exact production app with fakes.
 */
import { appError } from '@hawa-ghadi/core';
import compression from 'compression';
import express, { type Express, type Request, type RequestHandler } from 'express';
import type { ServerConfig } from './config.js';
import { clientKey } from './http/client-key.js';
import { sendError } from './http/respond.js';
import { securityHeaders } from './http/security-headers.js';
import { createErrorHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { createRequestLog } from './middleware/request-log.js';
import { registerRoutes } from './routes.js';
import { type ServiceDeps, type Services, createServices } from './services/compose.js';
import { registerShortLinks } from './short-links.js';
import { MEDIA_ROUTE, mediaHandlers } from './static-media.js';
import { registerStaticWeb } from './static-web.js';

/** Model-backed routes cost free-tier quota; 30 a minute per client is generous for a family. */
export const AI_REQUESTS_PER_MINUTE = 30;
/** Everything else (health, catalog, air, places): a debounced place search stays far below. */
const API_REQUESTS_PER_MINUTE = 120;
/** A household of 12 people and 16 routines is about 8 kB of JSON. */
const BODY_LIMIT = '64kb';

/** An unknown API path or page: the same envelope everywhere. */
const notFound: RequestHandler = (_req, res) => {
  sendError(res, appError('NOT_FOUND'));
};

/** API responses carry a family's routines and place; shared caches must never keep them. */
const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};

export interface AppDeps extends ServiceDeps {
  /** Mints a request id when the caller did not send a safe one. */
  readonly newRequestId: () => string;
}

/** What the HTTP layer needs besides its services. */
export type HttpDeps = Pick<AppDeps, 'now' | 'logger' | 'newRequestId'>;

/** The Cloudflare-aware client key every limiter uses. */
function keyOf(req: Request): string {
  return clientKey(req.ip, req.get('cf-connecting-ip')).key;
}

/**
 * Builds the production app: the services from `deps`, inside the HTTP layer.
 * @example
 * const app = buildApp(loadConfig(), { genai, fetch, now: Date.now, logger, newRequestId: randomUUID });
 */
export function buildApp(config: ServerConfig, deps: AppDeps): Express {
  return assembleApp(config, createServices(config, deps), deps);
}

/**
 * The HTTP layer around ready-made services, so a test can mount fakes.
 * @example
 * const app = assembleApp(config, createServices(config, deps), deps);
 */
export function assembleApp(config: ServerConfig, services: Services, deps: HttpDeps): Express {
  const { now, logger } = deps;
  const app = express();
  app.disable('x-powered-by');
  // Traefik is the one trusted hop; the Cloudflare hop is proven by client-key.ts.
  app.set('trust proxy', config.trustProxyHops);
  app.use(
    createRequestLog(logger, now, deps.newRequestId),
    ...securityHeaders({ upgradeInsecureRequests: config.nodeEnv === 'production' }),
  );
  // A 48-hour series or a household is tens of kilobytes; gzip cuts it several-fold.
  app.use(compression());

  const limiter = (perMinute: number) => createRateLimiter({ perMinute, now, keyOf });
  const aiLimiter = limiter(AI_REQUESTS_PER_MINUTE);
  const json = express.json({ limit: BODY_LIMIT });
  const api = express.Router();
  api.use(limiter(API_REQUESTS_PER_MINUTE), noStore);
  registerRoutes(api, { ...services, now, aiLimiter, json });
  api.use(notFound);
  app.use('/api', api);

  // Before the web app's fallback, with its own 404, so a media address never gets the page.
  app.use(MEDIA_ROUTE, ...mediaHandlers(config.mediaDir), notFound);
  registerShortLinks(app);
  registerStaticWeb(app, config.webDistDir);
  app.use(notFound);
  app.use(createErrorHandler(logger));
  return app;
}
