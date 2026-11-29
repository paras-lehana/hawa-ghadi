/**
 * Which map features this server has switched on, asked once per page load.
 *
 * Responsibility: one health check shared by the place search and the air map, read as the basic
 * set (no Google suggestions, no heatmap) until it answers and whenever it fails, and the place
 * search's step down to the basic search for the rest of the visit once Google answers 503.
 * Boundary: the capabilities only; each feature decides what "switched off" looks like.
 */
import { useEffect, useState } from 'react';
import type { MapCapabilities } from '@hawa-ghadi/core/schemas';
import { fetchMapCapabilities } from '../api';

/** What a page assumes until the server says more, and when it cannot: basic search, no heatmap. */
export const BASIC_MAPS: MapCapabilities = { places: 'basic', heatmap: false };

/** The one health check of this page load, shared by every caller. */
let asked: Promise<MapCapabilities> | undefined;

/**
 * The server's map capabilities; the first call asks, later calls share its answer.
 * @example
 * const { places } = await fetchMapCapabilitiesOnce(); // 'google' when the server has a Places key
 */
export function fetchMapCapabilitiesOnce(): Promise<MapCapabilities> {
  asked ??= fetchMapCapabilities().then((found) => (found.ok ? found.value : BASIC_MAPS));
  return asked;
}

/**
 * Remembers for this page load that Google suggestions are off (a call answered 503), so the
 * place search stays on the basic search instead of asking again on every pause in typing.
 * @example
 * placesWentBasic();
 */
export function placesWentBasic(): void {
  asked = fetchMapCapabilitiesOnce().then((capabilities) => ({ ...capabilities, places: 'basic' }));
}

/**
 * The capabilities for a component: the basic set until the health check answers.
 * @example
 * const { heatmap } = useMapCapabilities();
 */
export function useMapCapabilities(): MapCapabilities {
  const [capabilities, setCapabilities] = useState(BASIC_MAPS);
  useEffect(() => {
    let mounted = true;
    void fetchMapCapabilitiesOnce().then((found) => {
      if (mounted) setCapabilities(found);
    });
    return () => {
      mounted = false;
    };
  }, []);
  return capabilities;
}
