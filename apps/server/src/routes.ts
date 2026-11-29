/**
 * Every route under /api, declared in one place.
 *
 * Responsibility: the GETs (health, the Google services catalog, air, the air map's grid and
 * heatmap tiles, the basic place search and Google place suggestions) and the three model-backed
 * POSTs. A GET validates its query (or tile path) against the core schema and hands the typed
 * value to a service; a POST runs AI limiter → same-site and JSON checks → JSON parser →
 * server-clock check on `today` → schema validation → service → envelope, with an AbortSignal tied
 * to the client's connection. Boundary: no logic; services orchestrate and core holds every rule.
 */
import {
  GOOGLE_SERVICES,
  type GoogleServicesResponse,
  type Result,
  airQuerySchema,
  askRequestSchema,
  explainRequestSchema,
  heatmapTileParamsSchema,
  placeDetailsQuerySchema,
  placeSuggestQuerySchema,
  placesQuerySchema,
  readProfileRequestSchema,
} from '@hawa-ghadi/core';
import type { RequestHandler, Router } from 'express';
import type { z } from 'zod';
import { abortOnClose, sendPng, sendResult } from './http/respond.js';
import { TILE_TTL_SECONDS } from './maps/heatmap-tiles.js';
import { requireJsonBody, requireOwnSite } from './middleware/request-origin.js';
import { requireServerToday } from './middleware/server-today.js';
import { validate } from './middleware/validate.js';
import type { Services } from './services/compose.js';

/** Everything the routes need: the services, the clock and the shared middleware. */
export interface RouteContext extends Services {
  readonly now: () => number;
  /** The stricter per-client limiter for model-backed routes. */
  readonly aiLimiter: RequestHandler;
  /** JSON body parser with the API's size limit. */
  readonly json: RequestHandler;
}

/**
 * Registers every API route on `router`.
 * @example
 * registerRoutes(api, ctx); // GET /health, /google/services, /air, /air/grid, /places, …; POST /ai/*
 */
export function registerRoutes(router: Router, ctx: RouteContext): void {
  // The catalog is a constant, so its body is built once.
  const catalog: GoogleServicesResponse = { services: [...GOOGLE_SERVICES] };
  router.get('/google/services', (_req, res) => {
    res.json(catalog);
  });
  router.get('/health', (_req, res) => {
    res.json(ctx.health());
  });

  const get = <S extends z.ZodType, R>(
    path: string,
    schema: S,
    job: (query: z.output<S>) => Promise<Result<R>>,
  ): void => {
    router.get(
      path,
      validate(schema, async (query, res) => sendResult(res, await job(query)), 'query'),
    );
  };
  get('/air', airQuerySchema, ({ lat, lon }) => ctx.air.air(lat, lon));
  get('/air/grid', airQuerySchema, ({ lat, lon }) => ctx.airGrid.grid(lat, lon));
  get('/places', placesQuerySchema, ({ q }) => ctx.air.places(q));
  get('/places/suggest', placeSuggestQuerySchema, ({ q, session }) =>
    ctx.suggestions.suggest(q, session),
  );
  get('/places/details', placeDetailsQuerySchema, ({ id, session }) =>
    ctx.suggestions.details(id, session),
  );
  router.get(
    '/air/heatmap/:z/:x/:y',
    validate(
      heatmapTileParamsSchema,
      async (tile, res) => sendPng(res, await ctx.heatmap.tile(tile), TILE_TTL_SECONDS),
      'params',
    ),
  );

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
