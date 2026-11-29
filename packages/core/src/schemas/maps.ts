/**
 * The map contracts: Google place suggestions behind the place search, and the air grid and
 * heatmap tiles behind the air map.
 *
 * Responsibility: one schema per request and response of `/api/places/suggest`,
 * `/api/places/details`, `/api/air/grid` and `/api/air/heatmap/:z/:x/:y`, plus the map capabilities
 * the health check reports, so the server and the web read one definition. Boundary: shapes only.
 */
import { z } from 'zod';
import { placeResultSchema } from './air.js';
import { userTextFieldSchema } from './common.js';
import { AQI_CATEGORIES } from './day.js';
import {
  MAX_AIR_GRID_CELLS,
  MAX_HEATMAP_ZOOM,
  MAX_LABEL_CHARS,
  MAX_LINE_CHARS,
  MAX_PLACE_ID_CHARS,
  MAX_PLACE_QUERY_CHARS,
  MAX_PLACE_SUGGESTIONS,
  MIN_HEATMAP_ZOOM,
} from './limits.js';

/**
 * A client-made id that ties one search's suggestions to its details call, which Google bills as
 * one session. 8 to 36 URL-safe characters: Google refuses a longer token, and a UUID fits.
 */
export const sessionTokenSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,36}$/, { error: 'Not a session token.' });

/** Google's opaque place id: letters, digits, '-' and '_'. */
const placeIdSchema = z
  .string()
  .max(MAX_PLACE_ID_CHARS)
  .regex(/^[A-Za-z0-9_-]+$/, { error: 'Not a place id.' });

/* ---------- GET /api/places/suggest?q=&session= ---------- */
export const placeSuggestQuerySchema = z.strictObject({
  q: userTextFieldSchema(MAX_PLACE_QUERY_CHARS),
  session: sessionTokenSchema,
});

export const placeSuggestionSchema = z.strictObject({
  id: placeIdSchema,
  /** The place itself ("Dwarka"). */
  name: z.string().min(1).max(MAX_LABEL_CHARS),
  /** Where it is ("New Delhi, Delhi, India"); empty when Google gives no second line. */
  detail: z.string().max(MAX_LINE_CHARS),
});
export type PlaceSuggestion = z.infer<typeof placeSuggestionSchema>;

export const placeSuggestionsSchema = z.strictObject({
  suggestions: z.array(placeSuggestionSchema).max(MAX_PLACE_SUGGESTIONS),
});
export type PlaceSuggestions = z.infer<typeof placeSuggestionsSchema>;

/* ---------- GET /api/places/details?id=&session= ---------- */
export const placeDetailsQuerySchema = z.strictObject({
  id: placeIdSchema,
  session: sessionTokenSchema,
});

export const placeDetailsSchema = z.strictObject({ place: placeResultSchema });
export type PlaceDetails = z.infer<typeof placeDetailsSchema>;

/* ---------- GET /api/air/grid?lat=&lon= (query: airQuerySchema) ---------- */
export const airGridCellSchema = z.strictObject({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  /** PM2.5 this hour (µg/m³) from the CAMS model. */
  pm25: z.number().min(0),
  /** The CPCB-scale estimate from this hour's PM2.5 and PM10. */
  aqi: z.number().int().min(0).max(500),
  category: z.enum(AQI_CATEGORIES),
});
export type AirGridCell = z.infer<typeof airGridCellSchema>;

export const airGridSchema = z.strictObject({
  /** The local hour the values are for (2026-11-19T07:00). */
  hour: z.string().min(1).max(MAX_LABEL_CHARS),
  /** Distance between neighbouring cell centres, in degrees of latitude and longitude. */
  stepDeg: z.number().positive().max(1),
  cells: z.array(airGridCellSchema).min(1).max(MAX_AIR_GRID_CELLS),
  /** Licence and credit line the map shows. */
  attribution: z.string().min(1).max(MAX_LINE_CHARS),
});
export type AirGrid = z.infer<typeof airGridSchema>;

/* ---------- GET /api/air/heatmap/:z/:x/:y (an image) ---------- */
export const heatmapTileParamsSchema = z
  .strictObject({
    z: z.coerce.number().int().min(MIN_HEATMAP_ZOOM).max(MAX_HEATMAP_ZOOM),
    x: z.coerce.number().int().min(0),
    y: z.coerce.number().int().min(0),
  })
  .refine((tile) => tile.x < 2 ** tile.z && tile.y < 2 ** tile.z, {
    error: 'The tile is outside the map at this zoom.',
  });
export type HeatmapTile = z.infer<typeof heatmapTileParamsSchema>;

/* ---------- the map capabilities in GET /api/health ---------- */
/** Whether this server suggests places with Google, and whether Google's heatmap tiles are on. */
export const mapCapabilitiesSchema = z.strictObject({
  places: z.enum(['google', 'basic']),
  heatmap: z.boolean(),
});
export type MapCapabilities = z.infer<typeof mapCapabilitiesSchema>;
