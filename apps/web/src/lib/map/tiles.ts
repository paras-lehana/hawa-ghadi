/**
 * The map's sources and their credits: OpenStreetMap's tiles as the basemap, and Google's
 * Universal AQI heatmap through this server.
 *
 * Responsibility: one place for each tile address, its zoom range and the credit it requires, so
 * the map adapter draws from the same table the credit line reads. Boundary: constants only and
 * no Leaflet import, so a page can show the credit without loading the map's chunk.
 */
import { MAX_HEATMAP_ZOOM, MIN_HEATMAP_ZOOM } from '@hawa-ghadi/core/schemas';
import { API_PATHS } from '../api';

/**
 * OpenStreetMap's own tiles: free with no key under its tile usage policy (the credit shown,
 * browser caching kept, light use). CARTO's Positron and Dark Matter now answer any request
 * without an API key with an "API key required" picture, so the quiet day and night look comes
 * from a filter on these tiles in map.css, which also follows a theme switch with no reload.
 */
export const BASE_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** A credit's parts: the name, and the page that explains its licence. */
export interface Credit {
  readonly name: string;
  readonly href: string;
}

/** What OpenStreetMap asks to be shown wherever its tiles are: "© OpenStreetMap contributors". */
export const BASEMAP_CREDIT: Credit = {
  name: 'OpenStreetMap',
  href: 'https://www.openstreetmap.org/copyright',
};

/** Google's heatmap tiles, fetched by this server so the API key never reaches the browser. */
export const HEATMAP_TILE_URL = `${API_PATHS.airHeatmap}/{z}/{x}/{y}`;

/** Google's credit for the heatmap, naming the scale its colours follow (not CPCB's). */
export const HEATMAP_CREDIT = 'Heatmap © Google Air Quality API (Universal AQI)';

/**
 * The zooms every map allows: Google's heatmap has tiles only in this range, so the map stops
 * where the heatmap would go blank (6 shows a whole state, 16 a few streets).
 */
export const MAP_ZOOM = { min: MIN_HEATMAP_ZOOM, max: MAX_HEATMAP_ZOOM } as const;

/** A map with no squares shows home at a district's scale, with its main roads: "yes, that is us". */
export const HOME_ZOOM = 11;
