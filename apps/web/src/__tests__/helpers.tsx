/**
 * Shared test helpers: fetch stubbing, JSON responses, routed rendering and a pinned household.
 *
 * Responsibility: keep tests on behaviour by hiding fetch and router plumbing. The household is
 * core's first sample (an input pinned from core's own data, never a hand-made plan). Boundary:
 * test-only; never imported by application code.
 */
import type { ReactElement } from 'react';
import { render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { type Mock, vi } from 'vitest';
import { SAMPLES } from '@hawa-ghadi/core/domain';
import type { Household, Provenance } from '@hawa-ghadi/core/schemas';

export const HTTP_OK = 200;

/** Core's first sample household (the Dwarka family). */
export function sampleHousehold(): Household {
  const first = SAMPLES[0];
  if (first === undefined) throw new Error('core ships no samples');
  return first.household;
}

export const GEMINI_PROVENANCE: Provenance = {
  mode: 'gemini',
  models: ['gemini-3.5-flash-lite'],
  latencyMs: 1200,
  steps: [],
};

/**
 * A JSON Response exactly as the server would send it.
 * @example
 * jsonResponse({ results: [] });
 */
export function jsonResponse(body: unknown, status: number = HTTP_OK): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Replaces global fetch with a mock answering `responses` in order.
 * @example
 * const fetchMock = stubFetch(jsonResponse({ results: [] }));
 */
export function stubFetch(...responses: readonly Response[]): Mock<typeof fetch> {
  const fetchMock = vi.fn<typeof fetch>();
  for (const response of responses) fetchMock.mockResolvedValueOnce(response);
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/**
 * Renders a tree inside a memory router at `path`.
 * @example
 * renderAt(<HomePage />, '/');
 */
export function renderAt(ui: ReactElement, path = '/'): RenderResult {
  return render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);
}
