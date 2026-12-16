/**
 * Test helpers: a fake clock, a fake fetch over recorded Open-Meteo replies (it hands each upstream
 * the request too, so Google calls can be checked), a scripted model, config and app builders, and
 * one sample household. Every route runs in-process on the real app; fixtures pin inputs only, and
 * expected outputs are derived from core at test time. Google's helpers are in google-fakes.ts.
 */
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type Household, err, ok } from '@hawa-ghadi/core';
import type { Express } from 'express';
import { z } from 'zod';
import { OPEN_METEO_URLS } from '../air/upstream.js';
import type { ServerConfig } from '../config.js';
import { NO_GOOGLE } from './google-fakes.js';
import { createJsonLogger } from '../logger.js';
import { buildApp } from '../server.js';
import { createDailyBudget } from '../services/daily-budget.js';
import { plainRoutes } from '../services/model-routes.js';
import {
  type GenAiClient,
  type ModelCall,
  type ModelCaller,
  type TransportReply,
  createGenAiClient,
  createOfflineGenAiClient,
} from '../services/genai-client.js';

/** 2026-11-19 06:00 UTC = 11:30 IST, inside the recorded Delhi forecast (17–20 Nov local). */
export const CLOCK_START_MS = Date.UTC(2026, 10, 19, 6, 0, 0);
/** India's date at CLOCK_START_MS: the `today` every request sends. */
export const TODAY = '2026-11-19';

/** Recorded on 2026-11-19 00:18 IST with the exact query the client sends (Delhi, 96 hours). */
export const AIR_FIXTURE: unknown = readFixture('air-delhi.json');
/** Recorded on 2026-11-19 00:12 IST: "Lucknow", five hits (India, Australia ×2, Canada, USA). */
export const PLACES_FIXTURE: unknown = readFixture('places-lucknow.json');
/** Recorded 2026-11-29 (hour 23:30 IST) with the grid's exact query: 49 cells around Delhi. */
export const GRID_FIXTURE: unknown = readFixture('air-grid-delhi.json');

function readFixture(name: string): unknown {
  return JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8'));
}

/** Dadi with asthma (a flexible walk), a child on the school bus, a car commuter, in Dwarka. */
export function household(language: Household['language'] = 'en'): Household {
  return {
    place: { name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.59, lon: 77.05 },
    people: [
      { id: 'p1', label: 'Dadi', ageBand: '61-plus', conditions: ['asthma'] },
      { id: 'p2', label: 'Beta', ageBand: '6-10', conditions: [] },
      { id: 'p3', label: 'Papa', ageBand: '16-60', conditions: [] },
    ],
    routines: [
      {
        id: 'r1',
        kind: 'walk',
        label: 'Evening walk',
        personIds: ['p1'],
        start: '18:00',
        durationMin: 30,
        timing: { kind: 'flexible', earliest: '07:00', latest: '19:00' },
        mode: 'on-foot',
        distanceKm: 0,
        modeCanChange: false,
      },
      {
        id: 'r2',
        kind: 'commute',
        label: 'Office',
        personIds: ['p3'],
        start: '09:00',
        durationMin: 45,
        timing: { kind: 'fixed' },
        mode: 'car-closed-ac',
        distanceKm: 14,
        modeCanChange: true,
      },
    ],
    home: {
      windowSeal: 'average',
      bedroomM2: 12,
      ceilingM: 3,
      purifierCadrM3h: 0,
      cooking: 'lpg',
      habits: ['incense'],
      budget: 'under-10000',
    },
    language,
  };
}

/** Manually advanced clock so caches, limits, budgets and latencies are deterministic. */
export interface FakeClock {
  readonly now: () => number;
  advance(ms: number): void;
}

export function createFakeClock(start: number = CLOCK_START_MS): FakeClock {
  let current = start;
  return {
    now: () => current,
    advance(ms) {
      current += ms;
    },
  };
}

/** How the fake upstream answers one call: a JSON body, a status, or a thrown network error. */
export type Upstream = (url: URL, init?: RequestInit) => Promise<Response>;

export function json(body: unknown, status = 200): Promise<Response> {
  return Promise.resolve(Response.json(body, { status }));
}

/** Serves the air fixture to the air host and the places fixture to the geocoding host. */
export const recordedUpstream: Upstream = (url) =>
  url.hostname.startsWith('air-quality') ? json(AIR_FIXTURE) : json(PLACES_FIXTURE);

/** A fetch that records every URL and answers with `upstream`. */
function fakeFetch(upstream: Upstream = recordedUpstream): { fetch: typeof fetch; urls: URL[] } {
  const urls: URL[] = [];
  return {
    urls,
    fetch: (input, init) => {
      const url = new URL(input instanceof Request ? input.url : input);
      urls.push(url);
      return upstream(url, init);
    },
  };
}

/** The transport returning a model's reply text. */
export function modelReply(text: string | undefined): Promise<TransportReply> {
  return Promise.resolve(ok(text));
}

/** The transport reporting the gateway's HTTP error status. */
export function gatewayError(status: number): Promise<TransportReply> {
  return Promise.resolve(err({ status }));
}

/** A model that answers every call with `value` serialised to JSON. */
export function replyWith(value: unknown): ModelCaller {
  return () => modelReply(JSON.stringify(value));
}

/** A small reply contract for the model-path tests: one required field and one optional. */
export const answerSchema = z.object({
  answer: z.string().min(1),
  note: z.string().min(1).optional(),
});

/** A JSON request for {@link answerSchema}. */
export const answerRequest = {
  system: 'system',
  prompt: 'prompt',
  schema: answerSchema,
  maxOutputTokens: 100,
};

export const TEST_MODELS = ['model-a', 'model-b', 'model-c'] as const;

/** Secret values on the test config; no response may ever contain them. */
export const SECRETS = {
  internalKey: 'internal-secret-123',
  upstreamKey: 'upstream-secret-456',
} as const;

export function makeConfig(overrides: Partial<ServerConfig> = {}): ServerConfig {
  return {
    port: 0,
    llmService: {
      url: 'http://llm-service:8095',
      internalKey: SECRETS.internalKey,
      upstreamUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
      upstreamKey: SECRETS.upstreamKey,
      backupKeys: [],
      directFallback: true,
      lastResort: undefined,
      ref: 'hawa-ghadi',
      models: TEST_MODELS,
      dailyLimits: new Map(TEST_MODELS.map((model) => [model, 10])),
    },
    llmTimeoutMs: 1_000,
    trustProxyHops: 1,
    webDistDir: join(tmpdir(), 'hawa-ghadi-no-web-build'),
    mediaDir: undefined,
    nodeEnv: 'test',
    appVersion: '9.9.9',
    upstreams: OPEN_METEO_URLS,
    googleMaps: NO_GOOGLE,
    refused: [],
    ...overrides,
  };
}

/** A failover client over {@link TEST_MODELS} driven by `caller`, with no pause between retry rounds. */
export function makeClient(caller: ModelCaller, now: () => number = Date.now): GenAiClient {
  const budget = createDailyBudget({ limits: new Map(), now });
  const routes = plainRoutes(TEST_MODELS, caller);
  return createGenAiClient({ routes, timeoutMs: 1_000, now, budget, roundPauseMs: 0 });
}

export interface TestApp {
  readonly app: Express;
  readonly clock: FakeClock;
  readonly logs: string[];
  /** Model calls made through the scripted caller (empty for the offline client). */
  readonly calls: ModelCall[];
  /** Upstream URLs fetched (Open-Meteo). */
  readonly urls: URL[];
}

export interface AppOptions {
  /** The model's script; absent = the offline client (AI not configured). */
  readonly script?: ModelCaller;
  readonly genai?: GenAiClient;
  readonly upstream?: Upstream;
  readonly config?: Partial<ServerConfig>;
  readonly clockStart?: number;
}

/** Builds the real app with a fake clock, fake fetch, captured logs and a scripted or offline model. */
export function makeApp(options: AppOptions = {}): TestApp {
  const clock = createFakeClock(options.clockStart);
  const logs: string[] = [];
  const calls: ModelCall[] = [];
  const script = options.script;
  const scripted =
    script === undefined
      ? createOfflineGenAiClient()
      : makeClient((call) => {
          calls.push(call);
          return script(call);
        }, clock.now);
  const upstream = fakeFetch(options.upstream);
  let requests = 0;
  const app = buildApp(makeConfig(options.config), {
    genai: options.genai ?? scripted,
    fetch: upstream.fetch,
    now: clock.now,
    logger: createJsonLogger((line) => logs.push(line)),
    newRequestId: () => `test-request-${(requests += 1)}`,
  });
  return { app, clock, logs, calls, urls: upstream.urls };
}
