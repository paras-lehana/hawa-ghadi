/**
 * Typed API client for every server route.
 *
 * Responsibility: call /api, validate every response with the shared core zod schema (the same
 * contract the server is tested against) and turn every failure — no network, an error status,
 * an off-contract body — into a typed {@link ApiError} value. Boundary: the only module in the
 * web app that calls `fetch`; components receive `Result`s and never parse JSON. The plan itself
 * never waits on AI: the browser computes it with core, and these calls add the forecast, place
 * search, the family reader, the explainer and Ask.
 */
import { z } from 'zod';
import { ERROR_CODES, type ErrorCode, type Result } from '@hawa-ghadi/core';
import {
  type AirSeries,
  type AskRequest,
  type AskResponse,
  type ExplainRequest,
  type ExplainResponse,
  type GoogleServicesResponse,
  type PlaceResults,
  type ReadProfileRequest,
  type ReadProfileResponse,
  airResponseSchema,
  askResponseSchema,
  explainResponseSchema,
  googleServicesResponseSchema,
  placeResultsSchema,
  readProfileResponseSchema,
} from '@hawa-ghadi/core/schemas';

/** A failure the UI can show: always a known code and a user-safe message. */
export interface ApiError {
  readonly code: ErrorCode;
  readonly message: string;
  /** HTTP status, or 0 when the request never reached the server (offline, aborted). */
  readonly status: number;
}

export type ApiResult<T> = Result<T, ApiError>;

/** Every route the web calls, in one table. */
export const API_PATHS = {
  places: '/api/places',
  air: '/api/air',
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

function failure(code: ErrorCode, message: string, status: number): ApiResult<never> {
  return { ok: false, error: { code, message, status } };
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
 * GET /api/places — places matching a search (Open-Meteo Geocoding, cached by the server).
 * @example
 * const found = await searchPlaces('Lucknow');
 */
export function searchPlaces(q: string, signal?: AbortSignal): Promise<ApiResult<PlaceResults>> {
  const query = new URLSearchParams({ q }).toString();
  return request(`${API_PATHS.places}?${query}`, placeResultsSchema, signal);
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
  const query = new URLSearchParams({ lat: String(lat), lon: String(lon) }).toString();
  return request(`${API_PATHS.air}?${query}`, airResponseSchema, signal);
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
