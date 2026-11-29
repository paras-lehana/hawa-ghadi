/**
 * Every route under /api, declared in one place.
 *
 * Responsibility: GET /health (version, whether the GenAI path is live, the last forecast's
 * source), GET /google/services (core's catalog), GET /air and /places (validated query → air
 * service) and the three model-backed POSTs, each wired the same thin way: AI limiter → JSON
 * parser → server-clock check on `today` → schema validation → service → envelope, with an
 * AbortSignal tied to the client's connection. Boundary: no logic and no secrets in any body;
 * services orchestrate, core holds every rule, and the concurrency cap sits on the model client,
 * so a cache hit or a refusal never waits.
 */
import {
  GOOGLE_SERVICES,
  type GoogleServicesResponse,
  type Result,
  airQuerySchema,
  askRequestSchema,
  explainRequestSchema,
  placesQuerySchema,
  readProfileRequestSchema,
} from '@hawa-ghadi/core';
import type { RequestHandler, Response, Router } from 'express';
import type { z } from 'zod';
import type { AirService } from './air/air-service.js';
import type { ServerConfig } from './config.js';
import { abortOnClose, sendResult } from './http/respond.js';
import { requireJsonBody, requireOwnSite } from './middleware/request-origin.js';
import { requireServerToday } from './middleware/server-today.js';
import { validate } from './middleware/validate.js';
import type { AiServices } from './services/ai-services.js';
import type { GenAiClient } from './services/genai-client.js';

/** Everything the routes need, built once in server.ts. */
export interface RouteContext {
  readonly config: ServerConfig;
  readonly now: () => number;
  /** The model client as configured (health reports its flag and model names). */
  readonly genai: GenAiClient;
  readonly air: AirService;
  /** Built over the gated client: only their model calls take a concurrency slot. */
  readonly ai: AiServices;
  /** The stricter per-client limiter for model-backed routes. */
  readonly aiLimiter: RequestHandler;
  /** JSON body parser with the API's size limit. */
  readonly json: RequestHandler;
}

/**
 * Registers every API route on `router`.
 * @example
 * registerRoutes(api, ctx); // GET /health, /google/services, /air, /places; POST /ai/*
 */
export function registerRoutes(router: Router, ctx: RouteContext): void {
  // The catalog is a constant, so its body is built once.
  const catalog: GoogleServicesResponse = { services: [...GOOGLE_SERVICES] };
  router.get('/google/services', (_req, res) => {
    res.json(catalog);
  });
  router.get('/health', (_req, res) => {
    const { configured, models } = ctx.genai;
    const ai = { configured, models: [...models] };
    // `air.source` stays `cams-forecast` until a fetch falls back to the typical day.
    const air = { source: ctx.air.lastSource };
    res.json({ status: 'ok', version: ctx.config.appVersion, ai, air });
  });
  const forecast = async (cell: { lat: number; lon: number }, res: Response): Promise<void> => {
    sendResult(res, await ctx.air.air(cell.lat, cell.lon));
  };
  const search = async ({ q }: { q: string }, res: Response): Promise<void> => {
    sendResult(res, await ctx.air.places(q));
  };
  router.get('/air', validate(airQuerySchema, forecast, 'query'));
  router.get('/places', validate(placesQuerySchema, search, 'query'));

  const post = <S extends z.ZodType, R>(
    path: string,
    schema: S,
    job: (body: z.output<S>, signal: AbortSignal) => Promise<Result<R>>,
  ): void => {
    const handle = validate(schema, async (body, res) => {
      sendResult(res, await job(body, abortOnClose(res)));
    });
    router.post(
      path,
      ctx.aiLimiter,
      requireOwnSite,
      requireJsonBody,
      ctx.json,
      requireServerToday(ctx.now),
      handle,
    );
  };
  post('/ai/read-profile', readProfileRequestSchema, (body, sig) => ctx.ai.readProfile(body, sig));
  post('/ai/explain', explainRequestSchema, (body, sig) => ctx.ai.explain(body, sig));
  post('/ai/ask', askRequestSchema, (body, sig) => ctx.ai.ask(body, sig));
}
