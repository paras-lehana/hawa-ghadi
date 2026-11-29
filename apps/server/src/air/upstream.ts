/**
 * Outbound calls: the one way the server calls an outside API.
 *
 * Responsibility: hold every outside endpoint (Open-Meteo's two and Google Maps Platform's three),
 * refuse any URL off their hosts (HTTPS only, no credentials or custom port) on every call, bound
 * each call with a 5-second timeout, never follow a redirect, and accept a JSON reply only if it
 * matches the caller's zod schema and an image only if it is a PNG. Boundary: failures are typed
 * values with a status, never a body, a URL or a key.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import type { z } from 'zod';

/** Open-Meteo (free, no key, CC BY 4.0): the CAMS air-quality forecast and GeoNames search. */
export const OPEN_METEO_URLS = {
  airQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
} as const;

/** Google Maps Platform, called with the server's key: Places API (New) and Air Quality tiles. */
export const GOOGLE_MAPS_URLS = {
  autocomplete: 'https://places.googleapis.com/v1/places:autocomplete',
  placeDetails: 'https://places.googleapis.com/v1/places',
  heatmapTiles: 'https://airquality.googleapis.com/v1/mapTypes/UAQI_RED_GREEN/heatmapTiles',
} as const;

/** The air-data endpoints the air service calls. */
export type UpstreamUrls = Readonly<Record<keyof typeof OPEN_METEO_URLS, string>>;

/** Query parameters of an outbound call. */
type Params = Readonly<Record<string, string | number>>;

/** The only hosts the server calls: the hosts of the endpoints above. */
const ALLOWED_UPSTREAM_HOSTS: readonly string[] = [
  ...Object.values(OPEN_METEO_URLS),
  ...Object.values(GOOGLE_MAPS_URLS),
].map((url) => new URL(url).hostname);

/** Open-Meteo and Google answer in well under a second; 5 s stops a stalled call holding a request. */
const UPSTREAM_TIMEOUT_MS = 5_000;
/** The eight bytes every PNG file starts with. */
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

/** One validated JSON call; `label` names the reply in a failure's internal hint. */
export interface UpstreamRequest<S extends z.ZodType> {
  readonly fetch: typeof fetch;
  /** The endpoint without its query string. */
  readonly endpoint: string;
  readonly params: Params;
  readonly schema: S;
  readonly label: 'air' | 'places' | 'air-grid' | 'place-suggestions' | 'place-details';
  /** Extra request headers, such as an API key; never logged. */
  readonly headers?: Readonly<Record<string, string>>;
  /** A JSON body, which makes the call a POST. */
  readonly body?: unknown;
}

/**
 * True for an HTTPS URL on an allow-listed host, without credentials or a custom port.
 * @example
 * isAllowedUpstream('http://169.254.169.254/latest'); // false
 */
export function isAllowedUpstream(raw: string): boolean {
  if (!URL.canParse(raw)) return false;
  const { protocol, hostname, username, password, port } = new URL(raw);
  const bare = username === '' && password === '' && port === '';
  return bare && protocol === 'https:' && ALLOWED_UPSTREAM_HOSTS.includes(hostname);
}

/** The endpoint with its query parameters. */
function urlOf(endpoint: string, params: Params): URL {
  const url = new URL(endpoint);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, String(value));
  return url;
}

/** Calls `url` and reads a successful reply with `read`, or says why it could not. */
async function callUpstream<T>(
  fetchFn: typeof fetch,
  url: URL,
  init: RequestInit,
  read: (response: Response) => Promise<T>,
): Promise<Result<T>> {
  if (!isAllowedUpstream(url.href)) {
    return err(appError('UPSTREAM_FAILURE', undefined, 'upstream host is not allow-listed'));
  }
  const signal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
  try {
    // The allow-list checks the first URL only, so a redirect would leave it: never follow one.
    const response = await fetchFn(url, { ...init, signal, redirect: 'error' });
    if (response.ok) return ok(await read(response));
    return err(appError('UPSTREAM_FAILURE', undefined, `upstream status ${response.status}`));
  } catch {
    const code = signal.aborted ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FAILURE';
    return err(appError(code, undefined, 'upstream unreachable or timed out'));
  }
}

/** A GET, or a JSON POST when there is a body; the caller's headers ride along. */
function jsonInit(request: Pick<UpstreamRequest<z.ZodType>, 'headers' | 'body'>): RequestInit {
  const headers = { Accept: 'application/json', ...request.headers };
  if (request.body === undefined) return { headers };
  const body = JSON.stringify(request.body);
  return { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body };
}

/**
 * Calls the endpoint with its query parameters and returns the reply only if it matches the schema.
 * @example
 * await fetchUpstreamReply({ fetch, endpoint: OPEN_METEO_URLS.geocoding, params: { name: 'Pune' }, schema, label: 'places' });
 */
export async function fetchUpstreamReply<S extends z.ZodType>(
  request: UpstreamRequest<S>,
): Promise<Result<z.infer<S>>> {
  const url = urlOf(request.endpoint, request.params);
  const body = await callUpstream<unknown>(request.fetch, url, jsonInit(request), (response) =>
    response.json(),
  );
  if (!body.ok) return body;
  const reply = request.schema.safeParse(body.value);
  if (reply.success) return ok(reply.data);
  return err(appError('UPSTREAM_FAILURE', undefined, `${request.label} reply invalid`));
}

/**
 * GETs an image and returns it only if it is a PNG.
 * @example
 * await fetchUpstreamPng(fetch, `${GOOGLE_MAPS_URLS.heatmapTiles}/10/730/420`, { key });
 */
export async function fetchUpstreamPng(
  fetchFn: typeof fetch,
  endpoint: string,
  params: Params,
): Promise<Result<Buffer>> {
  const init = { headers: { Accept: 'image/png' } };
  const image = await callUpstream(fetchFn, urlOf(endpoint, params), init, async (response) =>
    Buffer.from(await response.arrayBuffer()),
  );
  if (!image.ok) return image;
  const isPng = PNG_SIGNATURE.every((byte, index) => image.value[index] === byte);
  return isPng ? image : err(appError('UPSTREAM_FAILURE', undefined, 'image is not a PNG'));
}
