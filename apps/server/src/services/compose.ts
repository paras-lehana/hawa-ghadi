/**
 * Composition root for the services the API serves: air, the air map, place suggestions, the three
 * GenAI jobs and the health report.
 *
 * Responsibility: build each service once from the config and the injected outside world, with the
 * concurrency gate on the model client. Boundary: no HTTP (server.ts mounts these services), so a
 * route test can mount fakes instead.
 */
import type { AirSource, MapCapabilities } from '@hawa-ghadi/core';
import { type AirService, createAirService } from '../air/air-service.js';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../logger.js';
import { type AirGridService, createAirGrid } from '../maps/air-grid.js';
import { type HeatmapTileService, createHeatmapTiles } from '../maps/heatmap-tiles.js';
import { type PlaceSuggestionService, createPlaceSuggestions } from '../maps/place-suggestions.js';
import { type AiServices, createAiServices } from './ai-services.js';
import { type GateLine, createConcurrencyGate, gateModelCalls } from './gated-genai.js';
import type { GenAiClient } from './genai-client.js';
import { generationBudgetMs } from './retry-timing.js';
import { SECOND_TRY_MS } from './service-kit.js';

/** Simultaneous model calls per instance: the gateway allows the container 30 calls a minute. */
const MAX_IN_FLIGHT_AI = 4;
/** Calls beyond the cap wait in line this long for a slot (an answer takes 2–10 s), at most this many. */
const AI_LINE: GateLine = { maxWaiting: 24, waitMs: 10_000 };

/**
 * The longest an AI request may run: its wait for a slot, one generation (every round) and the
 * second try after a refused reply. The HTTP server's request limit is built from this, and at the
 * default 25 s attempt it stays inside the 100 s a proxy such as Cloudflare waits for an answer.
 * @example
 * aiRequestBudgetMs(25_000); // 10000 + 50000 + 20000 = 80000
 */
export function aiRequestBudgetMs(modelTimeoutMs: number): number {
  return AI_LINE.waitMs + generationBudgetMs(modelTimeoutMs) + SECOND_TRY_MS;
}

/** What the services are built from. */
export interface ServiceDeps {
  /** The model client as configured; the concurrency gate is added here. */
  readonly genai: GenAiClient;
  /** Outbound HTTP for Open-Meteo and Google Maps Platform (the model gateway has its own inside `genai`). */
  readonly fetch: typeof fetch;
  readonly now: () => number;
  readonly logger: Logger;
}

/** The body of GET /api/health. */
export interface HealthReport {
  readonly status: 'ok';
  readonly version: string;
  /** Whether the GenAI path is live, and its models in failover order. */
  readonly ai: { readonly configured: boolean; readonly models: readonly string[] };
  /** `cams-forecast` until a fetch falls back to the typical day. */
  readonly air: { readonly source: AirSource };
  /** Whether place suggestions come from Google, and whether Google's heatmap tiles are on. */
  readonly maps: MapCapabilities;
}

export interface Services {
  readonly air: AirService;
  /** The air map's grid around a place. */
  readonly airGrid: AirGridService;
  /** Google place suggestions and lookups, or the basic stand-in without a key. */
  readonly suggestions: PlaceSuggestionService;
  /** Google's heatmap tiles, or the switched-off stand-in. */
  readonly heatmap: HeatmapTileService;
  /** Built over the gated client: only their model calls take a concurrency slot. */
  readonly ai: AiServices;
  /** Read per request, because the air source changes when a forecast falls back. */
  readonly health: () => HealthReport;
}

/**
 * Builds the services. Only model calls take a gate slot, so a cache hit or a refusal never waits
 * behind slow answers; a call that finds no slot waits in a short line, and past it serves the
 * offline twin.
 * @example
 * const services = createServices(config, { genai, fetch, now: Date.now, logger });
 */
export function createServices(config: ServerConfig, deps: ServiceDeps): Services {
  const { genai, now, logger } = deps;
  const outside = { fetch: deps.fetch, now, logger };
  const air = createAirService({ ...outside, upstreams: config.upstreams });
  const airGrid = createAirGrid({ ...outside, url: config.upstreams.airQuality });
  const suggestions = createPlaceSuggestions({ ...outside, google: config.googleMaps });
  const heatmap = createHeatmapTiles({ ...outside, google: config.googleMaps });
  const gatedGenai = gateModelCalls(genai, createConcurrencyGate(MAX_IN_FLIGHT_AI, AI_LINE));
  const ai = createAiServices({ genai: gatedGenai, now, logger }, air);
  const aiStatus = { configured: genai.configured, models: [...genai.models] };
  const maps: MapCapabilities = { places: suggestions.mode, heatmap: heatmap.enabled };
  const health = (): HealthReport => ({
    status: 'ok',
    version: config.appVersion,
    ai: aiStatus,
    air: { source: air.lastSource },
    maps,
  });
  return { air, airGrid, suggestions, heatmap, ai, health };
}
