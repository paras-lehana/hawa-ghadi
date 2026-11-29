/**
 * Upstream JSON fetch — the one way the server calls Open-Meteo.
 *
 * Responsibility: refuse any URL off the upstream allow-list (HTTPS to the two Open-Meteo hosts,
 * no credentials or custom port), bound each call with a 5-second timeout and type the failures.
 * Boundary: `fetchUpstreamJson` returns JSON as `unknown`; `fetchUpstreamReply` adds the query string
 * and the caller's zod schema; errors carry a status, no body.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
import type { z } from 'zod';

/** The only hosts the server fetches air data from. */
const ALLOWED_UPSTREAM_HOSTS: readonly string[] = [
  'air-quality-api.open-meteo.com',
  'geocoding-api.open-meteo.com',
];

/** Open-Meteo answers in well under a second; 5 s stops a stalled call from holding a request. */
const UPSTREAM_TIMEOUT_MS = 5_000;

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
  // The SSRF guard sits at the call site, not only in the startup self-test.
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
 * GETs `base` with its query parameters and returns the reply only if it matches `schema`.
 * @example
 * await fetchUpstreamReply(fetch, 'https://geocoding-api.open-meteo.com/v1/search', { name: 'Pune' }, schema, 'places');
 */
export async function fetchUpstreamReply<S extends z.ZodType>(
  fetchFn: typeof fetch,
  base: string,
  params: Readonly<Record<string, string | number>>,
  schema: S,
  what: string,
): Promise<Result<z.infer<S>>> {
  const url = new URL(base);
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, String(value)));
  const body = await fetchUpstreamJson(fetchFn, url);
  if (!body.ok) return body;
  const reply = schema.safeParse(body.value);
  if (reply.success) return ok(reply.data);
  return err(appError('UPSTREAM_FAILURE', undefined, `${what} reply invalid`));
}
