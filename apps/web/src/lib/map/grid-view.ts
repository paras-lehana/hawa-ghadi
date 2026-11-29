/**
 * What the air map draws and says for each cell of the air grid: its square, its colour, and
 * where it lies from home in words.
 *
 * Responsibility: pure geometry and words over the grid the server sends (`airGridSchema`), so
 * the map adapter only draws and the readings list only lists. Boundary: no Leaflet and no React;
 * the colours are core's CPCB fills and the distances core's `greatCircleKm`.
 */
import { AQI_CATEGORY_STYLE, NAQI_INDEX_UPPER, greatCircleKm } from '@hawa-ghadi/core/domain';
import {
  AQI_CATEGORIES,
  type AirGrid,
  type AirGridCell,
  type AqiCategory,
  hhmmSchema,
  isoDateSchema,
} from '@hawa-ghadi/core/schemas';
import { formatAmount } from '../plan/numbers';
import { formatShortDate } from '../plan/time';
import { CATEGORY_WORDS } from '../plan/words';

/** A position on the map, in WGS84 degrees. */
export interface MapPoint {
  readonly lat: number;
  readonly lon: number;
}

/** A box on the map, by its edges in degrees. */
export interface MapBox {
  readonly south: number;
  readonly west: number;
  readonly north: number;
  readonly east: number;
}

/** One cell as the readings list says it. */
export interface CellReading {
  readonly cell: AirGridCell;
  /** "Your area" for the cell home is in, else "11 km north-east". */
  readonly where: string;
  /** From home to the cell's centre, in whole km. */
  readonly km: number;
}

/** The cleanest and the worst cell; the nearer one wins a tie. */
export interface GridExtremes {
  readonly cleanest: CellReading;
  readonly worst: CellReading;
}

/** The eight compass points, clockwise from north. */
const COMPASS_POINTS = [
  'north',
  'north-east',
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
] as const;
/** One compass point is an eighth of a turn. */
const TURN_PER_POINT = (2 * Math.PI) / COMPASS_POINTS.length;

/** What the readings list calls the cell the family lives in. */
export const HOME_CELL_WORDS = 'Your area';

/**
 * The square a cell covers: its centre, half a step to each side.
 * @example
 * cellBox({ lat: 28.6, lon: 77.2 }, 0.1); // { south: 28.55, west: 77.15, north: 28.65, east: 77.25 }
 */
export function cellBox(cell: MapPoint, stepDeg: number): MapBox {
  const half = stepDeg / 2;
  return {
    south: cell.lat - half,
    west: cell.lon - half,
    north: cell.lat + half,
    east: cell.lon + half,
  };
}

/**
 * The box around every cell of a grid, which the map fits on screen.
 * @example
 * gridBox({ cells, stepDeg: 0.1 }); // the 7 × 7 cells' outer edges
 */
export function gridBox(grid: {
  readonly cells: readonly MapPoint[];
  readonly stepDeg: number;
}): MapBox {
  const boxes = grid.cells.map((cell) => cellBox(cell, grid.stepDeg));
  return {
    south: Math.min(...boxes.map((box) => box.south)),
    west: Math.min(...boxes.map((box) => box.west)),
    north: Math.max(...boxes.map((box) => box.north)),
    east: Math.max(...boxes.map((box) => box.east)),
  };
}

/**
 * How wide a square is on the ground: a step of latitude, in whole km.
 * @example
 * cellSizeKm(0.1); // 11
 */
export function cellSizeKm(stepDeg: number): number {
  return Math.round(greatCircleKm(0, 0, stepDeg, 0));
}

/**
 * A category's CPCB fill colour, from core's one colour table.
 * @example
 * cellColour('poor'); // '#FF6500'
 */
export function cellColour(category: AqiCategory): string {
  return AQI_CATEGORY_STYLE[category].fill;
}

/**
 * A category's index span on the CPCB scale, from core's band edges, for the map's key.
 * @example
 * categorySpan('good'); // '0–50'
 * categorySpan('poor'); // '201–300'
 */
export function categorySpan(category: AqiCategory): string {
  const index = AQI_CATEGORIES.indexOf(category);
  const low = index === 0 ? 0 : (NAQI_INDEX_UPPER[index - 1] ?? 0) + 1;
  return `${low}–${NAQI_INDEX_UPPER[index] ?? low}`;
}

/**
 * One cell's reading in words.
 * @example
 * readingWords(cell); // 'AQI 312 (Very poor), PM2.5 183 µg/m³'
 */
export function readingWords(cell: AirGridCell): string {
  return `AQI ${cell.aqi} (${CATEGORY_WORDS[cell.category]}), PM2.5 ${formatAmount(cell.pm25)} µg/m³`;
}

/**
 * The compass point from one position towards another (eight points).
 * @example
 * compassPoint({ lat: 28.6, lon: 77.2 }, { lat: 28.7, lon: 77.3 }); // 'north-east'
 */
export function compassPoint(from: MapPoint, to: MapPoint): string {
  // Signed distances north and east, so the angle is a true bearing at any latitude.
  const north = Math.sign(to.lat - from.lat) * greatCircleKm(from.lat, from.lon, to.lat, from.lon);
  const east = Math.sign(to.lon - from.lon) * greatCircleKm(from.lat, from.lon, from.lat, to.lon);
  const points = Math.round(Math.atan2(east, north) / TURN_PER_POINT);
  return COMPASS_POINTS[(points + COMPASS_POINTS.length) % COMPASS_POINTS.length] ?? 'north';
}

/** True when `point` lies in the cell's square (its edges count). */
function inCell(cell: MapPoint, stepDeg: number, point: MapPoint): boolean {
  const box = cellBox(cell, stepDeg);
  return (
    point.lat >= box.south &&
    point.lat <= box.north &&
    point.lon >= box.west &&
    point.lon <= box.east
  );
}

/**
 * Every cell with where it lies from home, nearest first.
 * @example
 * readingsByDistance(grid, household.place)[0]?.where; // 'Your area'
 */
export function readingsByDistance(grid: AirGrid, home: MapPoint): CellReading[] {
  return grid.cells
    .map((cell) => {
      const km = Math.round(greatCircleKm(home.lat, home.lon, cell.lat, cell.lon));
      const where = inCell(cell, grid.stepDeg, home)
        ? HOME_CELL_WORDS
        : `${km} km ${compassPoint(home, cell)}`;
      return { cell, where, km };
    })
    .sort((a, b) => a.km - b.km || a.where.localeCompare(b.where));
}

/**
 * The cleanest and the worst of the readings (lowest and highest AQI estimate).
 * @example
 * gridExtremes(readingsByDistance(grid, home))?.cleanest.where; // '22 km south-west'
 */
export function gridExtremes(readings: readonly CellReading[]): GridExtremes | undefined {
  const [first, ...rest] = readings;
  if (first === undefined) return undefined;
  return rest.reduce<GridExtremes>(
    (found, reading) => ({
      cleanest: reading.cell.aqi < found.cleanest.cell.aqi ? reading : found.cleanest,
      worst: reading.cell.aqi > found.worst.cell.aqi ? reading : found.worst,
    }),
    { cleanest: first, worst: first },
  );
}

/**
 * The grid's time in words (the model's current slot, often a quarter hour); a time in another
 * format is shown as sent.
 * @example
 * gridHourWords('2026-11-19T07:30'); // '07:30 on Thu, 19 Nov'
 */
export function gridHourWords(hour: string): string {
  const [date = '', clock = ''] = hour.split('T');
  const readable = isoDateSchema.safeParse(date).success && hhmmSchema.safeParse(clock).success;
  return readable ? `${clock} on ${formatShortDate(date)}` : hour;
}
