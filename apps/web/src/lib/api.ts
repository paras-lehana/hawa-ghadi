/**
 * Typed client for every server route.
 *
 * Responsibility: call /api, check every reply against core's zod schema (the contract the server
 * is tested against) and turn every failure (no network, an error status, an off-contract body)
 * into a typed ApiError. Boundary: the only module in the web app that calls `fetch`.
 */
import { z } from 'zod';
import { ERROR_CODES, type ErrorCode, type Result } from '@hawa-ghadi/core';
import {
  type AirGrid,
  type AirSeries,
  type AskRequest,
  type AskResponse,
  type ExplainRequest,
  type ExplainResponse,
  type GoogleServicesResponse,
  type MapCapabilities,
  type PlaceDetails,
  type PlaceResults,
  type PlaceSuggestions,
  type ReadProfileRequest,
  type ReadProfileResponse,
  airGridSchema,
  airResponseSchema,
  askResponseSchema,
  explainResponseSchema,
  googleServicesResponseSchema,
  mapCapabilitiesSchema,
  placeDetailsSchema,
  placeResultsSchema,
  placeSuggestionsSchema,
  readProfileResponseSchema,
} from '@hawa-ghadi/core/schemas';

/** A failure the UI can show: always a known code and a user-safe message. */
interface ApiError {
  readonly code: ErrorCode;
  readonly message: string;
  /** HTTP status, or 0 when the request never reached the server (offline, aborted). */
  readonly status: number;
}

export type ApiResult<T> = Result<T, ApiError>;

/** Every route the web calls, in one table. */
export const API_PATHS = {
  health: '/api/health',
  places: '/api/places',
  placeSuggest: '/api/places/suggest',
  placeDetails: '/api/places/details',
  air: '/api/air',
  airGrid: '/api/air/grid',
  /** Map tiles below it, `/{z}/{x}/{y}`, loaded by the map as images rather than fetched. */
  airHeatmap: '/api/air/heatmap',
  readProfile: '/api/ai/read-profile',
  explain: '/api/ai/explain',
  ask: '/api/ai/ask',
  googleServices: '/api/google/services',
} as const;

/** The status a request gets when it never reached the server. */
export const NETWORK_STATUS = 0;
export const NETWORK_ERROR_MESSAGE =
  'We could not reach Hawa Ghadi. Check your connection and try again.';
export const UNREADABLE_RESPONSE_MESSAGE =
  'The server sent a reply we could not read. Please try again.';

/** The server's error envelope (apps/server error handler): a known code and a safe message. */
const errorEnvelopeSchema = z.object({
  error: z.object({ code: z.enum(ERROR_CODES), message: z.string().min(1) }),
});

/** The one part of the health report the web reads: which map features are switched on. */
const healthMapsSchema = z.object({ maps: mapCapabilitiesSchema }).transform(({ maps }) => maps);

function failure(code: ErrorCode, message: string, status: number): ApiResult<never> {
  return { ok: false, error: { code, message, status } };
}

/** A path with its query string, every value encoded. */
function withQuery(path: string, params: Readonly<Record<string, string | number>>): string {
  const entries = Object.entries(params).map(([key, value]) => [key, String(value)]);
  return `${path}?${new URLSearchParams(entries).toString()}`;
}

/** GET when there is no payload, else POST it as JSON; the reply must match `schema`. */
async function request<S extends z.ZodType>(
  path: string,
  schema: S,
  signal: AbortSignal | undefined,
  payload?: unknown,
): Promise<ApiResult<z.output<S>>> {
  const init: RequestInit =
    payload === undefined
      ? { headers: { Accept: 'application/json' } }
      : {
          method: 'POST',
          headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        };
  let response: Response;
  try {
    response = await fetch(path, { ...init, signal: signal ?? null });
  } catch {
    // Offline, DNS or an aborted request: nothing reached the server.
    return failure('INTERNAL', NETWORK_ERROR_MESSAGE, NETWORK_STATUS);
  }
  const body: unknown = await response.json().catch(() => undefined);
  const envelope = response.ok ? undefined : errorEnvelopeSchema.safeParse(body);
  if (envelope?.success === true) {
    return failure(envelope.data.error.code, envelope.data.error.message, response.status);
  }
  const parsed = schema.safeParse(body);
  return parsed.success && response.ok
    ? { ok: true, value: parsed.data }
    : failure('INTERNAL', UNREADABLE_RESPONSE_MESSAGE, response.status);
}

/**
 * GET /api/health, read for its map capabilities: Google place suggestions and the heatmap.
 * @example
 * const maps = await fetchMapCapabilities(); // { ok: true, value: { places: 'basic', heatmap: false } }
 */
export function fetchMapCapabilities(signal?: AbortSignal): Promise<ApiResult<MapCapabilities>> {
  return request(API_PATHS.health, healthMapsSchema, signal);
}

/**
 * GET /api/places — places matching a search (Open-Meteo Geocoding, cached by the server).
 * @example
 * const found = await searchPlaces('Lucknow');
 */
export function searchPlaces(q: string, signal?: AbortSignal): Promise<ApiResult<PlaceResults>> {
  return request(withQuery(API_PATHS.places, { q }), placeResultsSchema, signal);
}

/**
 * GET /api/places/suggest — Google's suggestions for the text typed so far, in one session.
 * @example
 * const found = await fetchPlaceSuggestions('Dwar', crypto.randomUUID());
 */
export function fetchPlaceSuggestions(
  q: string,
  session: string,
  signal?: AbortSignal,
): Promise<ApiResult<PlaceSuggestions>> {
  const path = withQuery(API_PATHS.placeSuggest, { q, session });
  return request(path, placeSuggestionsSchema, signal);
}

/**
 * GET /api/places/details — the place a chosen suggestion names; it ends the search's session.
 * @example
 * const found = await fetchPlaceDetails(suggestion.id, session);
 */
export function fetchPlaceDetails(
  id: string,
  session: string,
  signal?: AbortSignal,
): Promise<ApiResult<PlaceDetails>> {
  return request(withQuery(API_PATHS.placeDetails, { id, session }), placeDetailsSchema, signal);
}

/**
 * GET /api/air — the hourly air series for a place (the forecast, or the labelled typical day).
 * @example
 * const air = await fetchAir(28.59, 77.05);
 */
export function fetchAir(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<ApiResult<AirSeries>> {
  return request(withQuery(API_PATHS.air, { lat, lon }), airResponseSchema, signal);
}

/**
 * GET /api/air/grid — this hour's air in the 7 × 7 cells around a place, for the air map.
 * @example
 * const grid = await fetchAirGrid(28.59, 77.05);
 */
export function fetchAirGrid(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<ApiResult<AirGrid>> {
  return request(withQuery(API_PATHS.airGrid, { lat, lon }), airGridSchema, signal);
}

/**
 * POST /api/ai/read-profile — the family's own words read into a draft the form shows for review.
 * @example
 * const read = await readProfile({ text: 'Dadi ko asthma hai', language: 'en' });
 */
export function readProfile(
  req: ReadProfileRequest,
  signal?: AbortSignal,
): Promise<ApiResult<ReadProfileResponse>> {
  return request(API_PATHS.readProfile, readProfileResponseSchema, signal, req);
}

/**
 * POST /api/ai/explain — the plan for one day in plain words; the server recomputes the plan.
 * @example
 * const explained = await explainPlan({ household, day: 'today', today: '2026-11-19' });
 */
export function explainPlan(
  req: ExplainRequest,
  signal?: AbortSignal,
): Promise<ApiResult<ExplainResponse>> {
  return request(API_PATHS.explain, explainResponseSchema, signal, req);
}

/**
 * POST /api/ai/ask — a question answered from the plan, a refusal, or a proposed change.
 * @example
 * const answer = await askPlan({ household, today, question: 'Walk at 6 pm?', history: [] });
 */
export function askPlan(req: AskRequest, signal?: AbortSignal): Promise<ApiResult<AskResponse>> {
  return request(API_PATHS.ask, askResponseSchema, signal, req);
}

/**
 * GET /api/google/services — the Google services catalog (variable names only, never values).
 * @example
 * const catalog = await fetchGoogleServices();
 */
export function fetchGoogleServices(
  signal?: AbortSignal,
): Promise<ApiResult<GoogleServicesResponse>> {
  return request(API_PATHS.googleServices, googleServicesResponseSchema, signal);
}
