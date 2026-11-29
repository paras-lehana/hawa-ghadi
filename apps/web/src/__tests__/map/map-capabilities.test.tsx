/**
 * The page's one health check: asked once and shared, read as the basic set when it fails, the
 * place search stepping down to basic for the rest of the visit, and the hook that starts basic
 * and updates when the answer comes. Each test loads a fresh module, so no answer is carried over.
 */
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as CapabilitiesModule from '../../lib/map/map-capabilities';
import { jsonResponse } from '../helpers';
import { healthWith, routeFetch } from './map-fixture';

async function freshModule(): Promise<typeof CapabilitiesModule> {
  vi.resetModules();
  return import('../../lib/map/map-capabilities');
}

beforeEach(() => {
  routeFetch({ '/api/health': healthWith('google', true) });
});

describe('fetchMapCapabilitiesOnce', () => {
  it('asks the server once and shares the answer', async () => {
    const fetchMock = routeFetch({ '/api/health': healthWith('google', true) });
    const { fetchMapCapabilitiesOnce } = await freshModule();
    const [first, second] = await Promise.all([
      fetchMapCapabilitiesOnce(),
      fetchMapCapabilitiesOnce(),
    ]);
    expect(first).toEqual({ places: 'google', heatmap: true });
    expect(second).toBe(first);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reads a failed check as the basic set', async () => {
    routeFetch({
      '/api/health': () => jsonResponse({ error: { code: 'INTERNAL', message: 'x' } }, 500),
    });
    const { BASIC_MAPS, fetchMapCapabilitiesOnce } = await freshModule();
    expect(await fetchMapCapabilitiesOnce()).toEqual(BASIC_MAPS);
  });

  it('keeps the place search on basic after Google answered 503, and the heatmap as it was', async () => {
    const { fetchMapCapabilitiesOnce, placesWentBasic } = await freshModule();
    placesWentBasic();
    expect(await fetchMapCapabilitiesOnce()).toEqual({ places: 'basic', heatmap: true });
  });
});

describe('useMapCapabilities', () => {
  it('starts with the basic set and takes the answer when it comes', async () => {
    const { BASIC_MAPS, useMapCapabilities } = await freshModule();
    const { result } = renderHook(() => useMapCapabilities());
    expect(result.current).toEqual(BASIC_MAPS);
    await waitFor(() => expect(result.current).toEqual({ places: 'google', heatmap: true }));
  });

  it('ignores an answer that arrives after the component has gone', async () => {
    const { BASIC_MAPS, fetchMapCapabilitiesOnce, useMapCapabilities } = await freshModule();
    const { result, unmount } = renderHook(() => useMapCapabilities());
    unmount();
    await fetchMapCapabilitiesOnce();
    expect(result.current).toEqual(BASIC_MAPS);
  });
});
