/**
 * CAQM's Graded Response Action Plan (GRAP) for the NCR: stages, restrictions and who it covers.
 *
 * Responsibility: the schedule dated 29.09.2026 as data (Delhi AQI thresholds, what each stage
 * restricts, in plain words) and the test for "is this place in the NCR". Boundary: data and one
 * predicate. The app only ever shows the stage the forecast IMPLIES; CAQM announces the actual
 * stage, so there is no "in force" field here. Source: CAQM GRAP revision 29.09.2026 (grade A);
 * the NCR box is our approximation of CAQM's district list (grade D).
 */
import { foldForMatch } from '../../security/normalise.js';

export const GRAP_SCHEDULE_DATE = '2026-09-29';

/** A stage starts above these Delhi AQI values: I above 200, II above 300, III above 400, IV above 450. */
export const GRAP_STAGE_ABOVE = [200, 300, 400, 450] as const;

export type GrapStage = 1 | 2 | 3 | 4;

export interface GrapStageInfo {
  readonly name: string;
  /** What the stage restricts, three lines a family or a society will notice. */
  readonly restrictions: readonly string[];
}

export const GRAP_STAGES: Readonly<Record<GrapStage, GrapStageInfo>> = {
  1: {
    name: 'Stage I (Poor, Delhi AQI 201-300)',
    restrictions: [
      'Dust rules apply at construction sites, and open burning of waste is banned.',
      'Strict pollution-certificate checks; visibly polluting and over-age vehicles are stopped.',
      'Older diesel generator sets need dual-fuel kits or retrofitted controls; small portable sets run only for listed emergency services.',
    ],
  },
  2: {
    name: 'Stage II (Very poor, Delhi AQI 301-400)',
    restrictions: [
      'Parking fees are raised to push people towards public transport.',
      'Roads are swept and sprinkled daily, and RWAs give electric heaters to guards and staff.',
      'Offices stagger their hours in Delhi and the NCR cities.',
    ],
  },
  3: {
    name: 'Stage III (Severe, Delhi AQI 401-450)',
    restrictions: [
      'Classes up to V move to hybrid in Delhi, Gurugram, Faridabad, Ghaziabad and Gautam Buddha Nagar.',
      'BS-III petrol and BS-IV diesel cars are restricted in Delhi and five NCR districts (disabled drivers exempt).',
      'Most dusty building work stops (digging, piling, demolition, tiling, road works); stone crushers and mining shut.',
    ],
  },
  4: {
    name: 'Stage IV (Severe+, Delhi AQI above 450)',
    restrictions: [
      'Classes VI to IX and XI also move to hybrid, and states may close colleges.',
      'Trucks are barred from Delhi unless LNG, CNG, electric or BS-VI diesel; states may impose odd-even.',
      'The building ban extends to highways, flyovers and pipelines; states may close non-emergency commercial activity.',
    ],
  },
};

/** Shown beside every implied stage: the plan never says a restriction applies. */
export const GRAP_NOTE =
  'This is the stage the forecast implies. CAQM announces the actual stage; check caqm.nic.in.';

/** Rough box around the NCR (Panipat to Alwar, Mahendragarh to Meerut); grade D. */
export const NCR_BOUNDS = { minLat: 27.2, maxLat: 29.6, minLon: 76.1, maxLon: 78.5 } as const;

/** The NCR spans these four regions; a place with another region is outside it whatever its position. */
const NCR_REGIONS: ReadonlySet<string> = new Set([
  'delhi',
  'national capital territory of delhi',
  'haryana',
  'uttar pradesh',
  'rajasthan',
]);

/**
 * Whether GRAP applies to a place: inside the NCR box and, when the region is known, in one of
 * the four NCR regions.
 * @example
 * isNcrPlace({ region: 'Delhi', lat: 28.6, lon: 77.1 }); // true
 * isNcrPlace({ region: 'Maharashtra', lat: 19.1, lon: 72.9 }); // false
 */
export function isNcrPlace(place: {
  readonly region?: string | undefined;
  readonly lat: number;
  readonly lon: number;
}): boolean {
  const { minLat, maxLat, minLon, maxLon } = NCR_BOUNDS;
  const inBox =
    place.lat >= minLat && place.lat <= maxLat && place.lon >= minLon && place.lon <= maxLon;
  return inBox && (place.region === undefined || NCR_REGIONS.has(foldForMatch(place.region)));
}
