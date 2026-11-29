/**
 * Express application factory — API plus static web, fully dependency-injected.
 *
 * Responsibility: assemble request ids and logging, security headers, compression, body limits,
 * per-client rate limits, routes, static serving and the error envelope in the right order.
 * Boundary: no listening, env reads, real clock, network or random ids — index.ts supplies those,
 * so tests build the exact production app with fakes.
 */
import { appError } from '@hawa-ghadi/core';
import compression from 'compression';
import express, { type Express, type Request, type RequestHandler } from 'express';
import { createAirService } from './air/air-service.js';
import type { ServerConfig } from './config.js';
import { clientKey } from './http/client-key.js';
import { sendError } from './http/respond.js';
import { securityHeaders } from './http/security-headers.js';
import type { Logger } from './logger.js';
import { createErrorHandler } from './middleware/error-handler.js';
import { createRateLimiter } from './middleware/rate-limit.js';
import { createRequestLog } from './middleware/request-log.js';
import { registerRoutes } from './routes.js';
import { createAiServices } from './services/ai-services.js';
import { createConcurrencyGate, gateModelCalls } from './services/gated-genai.js';
import type { GenAiClient } from './services/genai-client.js';
import { registerStaticWeb } from './static-web.js';

/** Model-backed routes cost free-tier quota; 30 a minute per client is generous for a family. */
export const AI_REQUESTS_PER_MINUTE = 30;
/** Everything else (health, catalog, air, places): a debounced place search stays far below. */
const API_REQUESTS_PER_MINUTE = 120;
/** Simultaneous model calls per instance: the gateway allows the container 30 calls a minute. */
const MAX_IN_FLIGHT_AI = 4;
/** A household of 12 people and 16 routines is about 8 kB of JSON. */
const BODY_LIMIT = '64kb';

/** An unknown API path or page: the same envelope everywhere. */
const notFound: RequestHandler = (_req, res) => {
  sendError(res, appError('NOT_FOUND'));
};

export interface AppDeps {
  readonly genai: GenAiClient;
  /** Outbound HTTP for Open-Meteo (the model gateway has its own inside `genai`). */
  readonly fetch: typeof fetch;
  readonly now: () => number;
  readonly logger: Logger;
  /** Mints a request id when the caller did not send a safe one. */
  readonly newRequestId: () => string;
}

/** The Cloudflare-aware client key every limiter uses. */
function keyOf(req: Request): string {
  return clientKey(req.ip, req.get('cf-connecting-ip')).key;
}

/**
 * Builds the Express app.
 * @example
 * const app = buildApp(loadConfig(), { genai, fetch, now: Date.now, logger, newRequestId: randomUUID });
 */
export function buildApp(config: ServerConfig, deps: AppDeps): Express {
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
  const air = createAirService({ fetch: deps.fetch, upstreams: config.upstreams, now, logger });
  // Only model calls take a slot, so a cache hit or a refusal never waits or gets a
  // 429 behind slow answers; a call that finds no slot serves the offline twin.
  const genai = gateModelCalls(deps.genai, createConcurrencyGate(MAX_IN_FLIGHT_AI));
  const ctx = {
    config,
    now,
    genai: deps.genai,
    air,
    ai: createAiServices({ genai, now, logger }, air),
    aiLimiter: limiter(AI_REQUESTS_PER_MINUTE),
    json: express.json({ limit: BODY_LIMIT }),
  };

  const api = express.Router();
  api.use(limiter(API_REQUESTS_PER_MINUTE), (_req, res, next) => {
    // Responses carry a family's routines and place; shared caches must never keep them.
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  registerRoutes(api, ctx);
  api.use(notFound);
  app.use('/api', api);

  registerStaticWeb(app, config.webDistDir);
  app.use(notFound);
  app.use(createErrorHandler(logger));
  return app;
}
