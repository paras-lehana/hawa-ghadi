/**
 * Indoor air model constants: leakage, purifier performance, airing and the DIY filter.
 *
 * Responsibility: every parameter of the steady-state room model
 * `C_in = (P·a·C_out + S/V) / (a + k + CADR_eff/V)` with its source: penetration, air exchange
 * by how well the windows seal, deposition, the purifier field derating and cap, the airing rule
 * and the two DIY box-fan filters. Boundary: data only; `engine/indoor.ts` evaluates it. The
 * textbook model predicts an indoor/outdoor ratio near 0.08 with a purifier, far better than Delhi
 * field results (a Shanghai trial -57%, Delhi homes with purifiers only ~10% cleaner), so the
 * purifier's rated CADR is derated and the claimed cut is capped; sources can push the ratio above 1.
 */
import type { Range } from '../../schemas/common.js';
import type { Budget, Home, WindowSeal } from '../../schemas/household.js';

/** Fraction of outdoor PM2.5 that gets through the envelope (grade D, range 0.8-1.0). */
export const PENETRATION = 0.9;
/** PM2.5 deposition on indoor surfaces, per hour (Liao 0.19, AHAM 0.204). */
export const DEPOSITION_PER_H = 0.2;

/** Air changes per hour with the windows shut (research 02 section 5.3; grade D, ranges from Liao 0.3-4.5). */
export const SEAL_ACH: Readonly<Record<WindowSeal, Range>> = {
  'well-sealed': { low: 0.2, mid: 0.3, high: 0.5 },
  average: { low: 0.3, mid: 0.5, high: 1.0 },
  leaky: { low: 0.5, mid: 1.0, high: 1.5 },
};
/** One notch tighter, for the "seal the gaps" swap. */
export const SEAL_TIGHTER: Readonly<Record<WindowSeal, WindowSeal>> = {
  'well-sealed': 'well-sealed',
  average: 'well-sealed',
  leaky: 'average',
};

/** Air changes per hour with a window wide open (2-10; grade D). Sets the airing time. */
export const ACH_WINDOWS_OPEN = 4;
/** Share of the room's air replaced when airing: 80% takes -ln(0.2)/a hours. */
export const AIRING_REPLACEMENT = 0.8;

/** Whole-home volume as a multiple of the bedroom's: sources dilute into the flat (Liao's 82 m³ flat over a 33 m³ room). */
export const HOME_VOLUME_PER_BEDROOM = 2.5;

/** The night the family sleeps in the bedroom: from 22:00 to 06:00 (research 02 section 0). */
export const SLEEP_FROM_HOUR = 22;
export const SLEEP_TO_HOUR = 6;

/** Purifier clean-air delivery per room volume that gives an 80% cut: AHAM's 4.8 equivalent air changes per hour. */
export const PURIFIER_TARGET_EACH = 4.8;
/** Share of the rated CADR a purifier delivers in a real home (low 0.3, high 0.7; grade D, from the field results above). */
export const PURIFIER_FIELD_FACTOR: Range = { low: 0.3, mid: 0.5, high: 0.7 };
/** The model never claims a cut beyond AHAM's design target of 80%. */
export const PURIFIER_MAX_REDUCTION = 0.8;
/** A purifier's CADR is quoted at the highest fan speed; sizing rounds up to this step (m³/h). */
export const CADR_STEP_M3H = 10;
/** Planning tariff in ₹ per kWh (the brief's; Delhi slabs run ₹3-8). */
export const ELECTRICITY_INR_PER_KWH = 8;
/** Typical purifier draw while running (Philips AC0920 21 W, the EPA-tested unit 41 W). */
export const PURIFIER_POWER_W = 30;

/** NCDC: on days above AQI 200 ventilate only between 12:00 and 16:00. */
export const NCDC_AIRING_HOURS = { from: 12, to: 16 } as const;
/** Other days: air in the cleanest half-hour between 10:00 and 17:00. */
export const DAYTIME_AIRING_HOURS = { from: 10, to: 17 } as const;
/** Minutes to air each room (10-30), inside the cleanest half-hour. */
export const AIRING_MINUTES = 15;
/** The search slot is half an hour so the airing falls inside one clean stretch. */
export const AIRING_SLOT_MINUTES = 30;

export interface DiyFilter {
  readonly id: string;
  readonly name: string;
  /** Measured smoke CADR (m³/h; Holder et al. 2022, US EPA chamber). */
  readonly cadrM3h: number;
  readonly powerW: number;
  /** Parts in ₹ (Indian prices, grade C; a fan ₹1,000-1,500 plus H13 or MERV 13 filters). */
  readonly costInr: number;
}

/** The two builds the swap offers; four filters give about 3.6 times one filter's CADR at the same power. */
export const DIY_FILTERS: readonly DiyFilter[] = [
  {
    id: 'single-filter-fan',
    name: 'Fan with one filter taped on',
    cadrM3h: 189,
    powerW: 77,
    costInr: 4500,
  },
  {
    id: 'corsi-rosenthal',
    name: 'Corsi-Rosenthal box (four filters)',
    cadrM3h: 681,
    powerW: 76,
    costInr: 6000,
  },
];

/** Most a family will spend once, by budget band (₹); `no-spend` allows only free changes. */
export const BUDGET_CAP_INR: Readonly<Record<Budget, number>> = {
  'no-spend': 0,
  'under-2000': 2000,
  'under-10000': 10000,
  any: Number.POSITIVE_INFINITY,
};

type Room = Pick<Home, 'bedroomM2' | 'ceilingM'>;

/**
 * Bedroom volume (m³).
 * @example
 * roomVolumeM3({ bedroomM2: 14, ceilingM: 2.75 }); // 38.5
 */
export function roomVolumeM3(room: Room): number {
  return room.bedroomM2 * room.ceilingM;
}

/**
 * The purifier CADR (m³/h, rated, at the highest speed) that gives 4.8 air changes an hour in the
 * bedroom, rounded up to the next 10.
 * @example
 * neededCadrM3h({ bedroomM2: 14, ceilingM: 2.75 }); // 190
 */
export function neededCadrM3h(room: Room): number {
  return Math.ceil((PURIFIER_TARGET_EACH * roomVolumeM3(room)) / CADR_STEP_M3H) * CADR_STEP_M3H;
}
