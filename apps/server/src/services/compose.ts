/**
 * Composition root for the services the API serves: air, the three GenAI jobs and the health report.
 *
 * Responsibility: build each service once from the config and the injected outside world, with the
 * concurrency gate on the model client. Boundary: no HTTP (server.ts mounts these services), so a
 * route test can mount fakes instead.
 */
import type { AirSource } from '@hawa-ghadi/core';
import { type AirService, createAirService } from '../air/air-service.js';
import type { ServerConfig } from '../config.js';
import type { Logger } from '../logger.js';
import { type AiServices, createAiServices } from './ai-services.js';
import { createConcurrencyGate, gateModelCalls } from './gated-genai.js';
import type { GenAiClient } from './genai-client.js';

/** Simultaneous model calls per instance: the gateway allows the container 30 calls a minute. */
const MAX_IN_FLIGHT_AI = 4;

/** What the services are built from. */
export interface ServiceDeps {
  /** The model client as configured; the concurrency gate is added here. */
  readonly genai: GenAiClient;
  /** Outbound HTTP for Open-Meteo (the model gateway has its own inside `genai`). */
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
}

export interface Services {
  readonly air: AirService;
  /** Built over the gated client: only their model calls take a concurrency slot. */
  readonly ai: AiServices;
  /** Read per request, because the air source changes when a forecast falls back. */
  readonly health: () => HealthReport;
}

/**
 * Builds the services. Only model calls take a gate slot, so a cache hit or a refusal never waits
 * behind slow answers, and a call that finds no slot serves the offline twin.
 * @example
 * const services = createServices(config, { genai, fetch, now: Date.now, logger });
 */
export function createServices(config: ServerConfig, deps: ServiceDeps): Services {
  const { genai, now, logger } = deps;
  const air = createAirService({ fetch: deps.fetch, upstreams: config.upstreams, now, logger });
  const gatedGenai = gateModelCalls(genai, createConcurrencyGate(MAX_IN_FLIGHT_AI));
  const ai = createAiServices({ genai: gatedGenai, now, logger }, air);
  const aiStatus = { configured: genai.configured, models: [...genai.models] };
  const health = (): HealthReport => ({
    status: 'ok',
    version: config.appVersion,
    ai: aiStatus,
    air: { source: air.lastSource },
  });
  return { air, ai, health };
}
