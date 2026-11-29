/**
 * Map test fixtures: an air grid in the shape the server sends, and a fetch stub that answers by
 * route, because the plan's map asks for the grid and the health check beside the plan's own calls.
 *
 * Responsibility: a 7 × 7 grid around the Dwarka sample with one clean corner and one bad cell,
 * built through core's own AQI arithmetic so its numbers agree with the contract. Boundary:
 * test-only; the grid is fixed so every assertion can name its cells.
 */
import { type Mock, vi } from 'vitest';
import { aqiFromConcentrations } from '@hawa-ghadi/core/engine';
import type { AirGrid, AirGridCell } from '@hawa-ghadi/core/schemas';
import { jsonResponse } from '../helpers';

/** The Dwarka sample's place, the centre of the grid. */
export const HOME = { lat: 28.59, lon: 77.05 } as const;
export const STEP_DEG = 0.1;
const SIDE = 7;
/** PM2.5 everywhere but the two marked cells. */
const TYPICAL_PM25 = 150;
/** The south-west corner is clean; the cell just north-east of home is the worst. */
const CLEAN_CORNER_PM25 = 40;
const WORST_PM25 = 300;

function cell(lat: number, lon: number, pm25: number): AirGridCell {
  const index = aqiFromConcentrations({ pm25 });
  if (index === undefined) throw new Error('core rates any PM2.5 value');
  return { lat, lon, pm25, aqi: index.aqi, category: index.category };
}

/** Row by row from the north-west corner, like the server's list. */
function cells(): AirGridCell[] {
  const reach = (SIDE - 1) / 2;
  const steps = Array.from({ length: SIDE }, (_, index) => index - reach);
  return steps.flatMap((south) =>
    steps.map((east) => {
      const lat = Math.round((HOME.lat - south * STEP_DEG) * 100) / 100;
      const lon = Math.round((HOME.lon + east * STEP_DEG) * 100) / 100;
      const corner = south === reach && east === -reach;
      const worst = south === -1 && east === 1;
      return cell(lat, lon, corner ? CLEAN_CORNER_PM25 : worst ? WORST_PM25 : TYPICAL_PM25);
    }),
  );
}

export const GRID: AirGrid = {
  hour: '2026-11-19T07:00',
  stepDeg: STEP_DEG,
  cells: cells(),
  attribution: 'Open-Meteo, CAMS (CC BY 4.0)',
};

/** Replies by path prefix, longest first; a path with no reply is a network failure. */
export type Routes = Readonly<Record<string, () => Response>>;

/**
 * Replaces fetch with one that answers by route, so the order of calls does not matter.
 * @example
 * routeFetch({ '/api/air/grid': () => jsonResponse(GRID) });
 */
export function routeFetch(routes: Routes): Mock<typeof fetch> {
  const prefixes = Object.keys(routes).sort((a, b) => b.length - a.length);
  const fetchMock = vi.fn<typeof fetch>((input) => {
    const path = String(input);
    const prefix = prefixes.find((candidate) => path.startsWith(candidate));
    const reply = prefix === undefined ? undefined : routes[prefix];
    return reply === undefined
      ? Promise.reject(new TypeError(`no route for ${path}`))
      : Promise.resolve(reply());
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The health report with the given map capabilities. */
export function healthWith(places: 'google' | 'basic', heatmap: boolean): () => Response {
  return () => jsonResponse({ status: 'ok', maps: { places, heatmap } });
}
