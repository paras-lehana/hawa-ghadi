/**
 * Upstream JSON fetch: the one way the server calls Open-Meteo.
 *
 * Responsibility: hold Open-Meteo's two endpoints, refuse any URL off their hosts (HTTPS only, no
 * credentials or custom port) on every call, bound each call with a 5-second timeout and validate
 * the reply with the caller's zod schema. Boundary: failures are typed values with a status, never
 * a body.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import type { z } from 'zod';

/** Open-Meteo (free, no key, CC BY 4.0): the CAMS air-quality forecast and GeoNames search. */
export const OPEN_METEO_URLS = {
  airQuality: 'https://air-quality-api.open-meteo.com/v1/air-quality',
  geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
} as const;

/** The air-data endpoints the air service calls. */
export type UpstreamUrls = Readonly<Record<keyof typeof OPEN_METEO_URLS, string>>;

/** The only hosts the server fetches air data from: the hosts of the endpoints above. */
const ALLOWED_UPSTREAM_HOSTS: readonly string[] = Object.values(OPEN_METEO_URLS).map(
  (url) => new URL(url).hostname,
);

/** Open-Meteo answers in well under a second; 5 s stops a stalled call from holding a request. */
const UPSTREAM_TIMEOUT_MS = 5_000;

/** One validated GET; `label` names the reply in a failure's internal hint. */
export interface UpstreamRequest<S extends z.ZodType> {
  readonly fetch: typeof fetch;
  /** The endpoint without its query string. */
  readonly endpoint: string;
  readonly params: Readonly<Record<string, string | number>>;
  readonly schema: S;
  readonly label: 'air' | 'places';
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

/**
 * GETs `url` and parses its JSON, or says why it could not.
 * @example
 * await fetchUpstreamJson(fetch, new URL('https://geocoding-api.open-meteo.com/v1/search?name=Pune'));
 */
async function fetchUpstreamJson(fetchFn: typeof fetch, url: URL): Promise<Result<unknown>> {
  if (!isAllowedUpstream(url.href)) {
    return err(appError('UPSTREAM_FAILURE', undefined, 'upstream host is not allow-listed'));
  }
  const signal = AbortSignal.timeout(UPSTREAM_TIMEOUT_MS);
  try {
    // The allow-list checks the first URL only, so a redirect would leave it: never follow one.
    const response = await fetchFn(url, {
      signal,
      redirect: 'error',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) return ok(await response.json());
    return err(appError('UPSTREAM_FAILURE', undefined, `upstream status ${response.status}`));
  } catch {
    const code = signal.aborted ? 'UPSTREAM_TIMEOUT' : 'UPSTREAM_FAILURE';
    return err(appError(code, undefined, 'upstream unreachable or timed out'));
  }
}

/**
 * GETs the endpoint with its query parameters and returns the reply only if it matches the schema.
 * @example
 * await fetchUpstreamReply({ fetch, endpoint: OPEN_METEO_URLS.geocoding, params: { name: 'Pune' }, schema, label: 'places' });
 */
export async function fetchUpstreamReply<S extends z.ZodType>(
  request: UpstreamRequest<S>,
): Promise<Result<z.infer<S>>> {
  const url = new URL(request.endpoint);
  for (const [name, value] of Object.entries(request.params)) {
    url.searchParams.set(name, String(value));
  }
  const body = await fetchUpstreamJson(request.fetch, url);
  if (!body.ok) return body;
  const reply = request.schema.safeParse(body.value);
  if (reply.success) return ok(reply.data);
  return err(appError('UPSTREAM_FAILURE', undefined, `${request.label} reply invalid`));
}
