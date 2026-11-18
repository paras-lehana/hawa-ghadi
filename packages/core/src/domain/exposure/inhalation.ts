/**
 * Inhalation rates by age band and activity, and the cigarette-equivalence rule.
 *
 * Responsibility: how much air a person breathes per hour (US EPA Exposure Factors Handbook 2011,
 * Table 6-2, converted to m³/h and averaged inside each app age band) and per day (Table 6-1,
 * used for the hours nobody described). Boundary: data only; `engine/exposure.ts` multiplies.
 * Values grade A, the grouping of EPA bands into ours grade D, and there is no Indian source:
 * Indian adults are lighter, so `IR_SCALE_LOW` carries the range. Each row is [mean, 95th percentile].
 */
import type { AgeBand } from '../../schemas/household.js';

export const ACTIVITY_LEVELS = ['sleep', 'sedentary', 'light', 'moderate', 'high'] as const;
export type ActivityLevel = (typeof ACTIVITY_LEVELS)[number];

/** Mean and 95th-percentile breathing rate. */
export type RatePair = readonly [mean: number, p95: number];

/** m³ per hour. Sedentary is up to 1.5 METs, light 1.5-3, moderate 3-6, high above 6. */
export const INHALATION: Readonly<Record<AgeBand, Readonly<Record<ActivityLevel, RatePair>>>> = {
  'under-1': {
    sleep: [0.18, 0.28],
    sedentary: [0.19, 0.28],
    light: [0.46, 0.66],
    moderate: [0.84, 1.32],
    high: [1.56, 2.46],
  },
  '1-5': {
    sleep: [0.27, 0.37],
    sedentary: [0.28, 0.38],
    light: [0.7, 0.92],
    moderate: [1.26, 1.7],
    high: [2.28, 3.06],
  },
  '6-10': {
    sleep: [0.27, 0.38],
    sedentary: [0.29, 0.38],
    light: [0.66, 0.9],
    moderate: [1.32, 1.74],
    high: [2.52, 3.54],
  },
  '11-15': {
    sleep: [0.3, 0.44],
    sedentary: [0.32, 0.45],
    light: [0.78, 1.02],
    moderate: [1.5, 2.04],
    high: [2.94, 4.2],
  },
  '16-60': {
    sleep: [0.29, 0.42],
    sedentary: [0.28, 0.42],
    light: [0.74, 0.97],
    moderate: [1.63, 2.29],
    high: [3.04, 4.5],
  },
  '61-plus': {
    sleep: [0.31, 0.43],
    sedentary: [0.3, 0.43],
    light: [0.72, 0.92],
    moderate: [1.52, 1.94],
    high: [2.84, 3.98],
  },
};

/** m³ per day (EPA Table 6-1): divided by 24 it is the background rate for waking hours at home. */
export const DAILY_INHALATION: Readonly<Record<AgeBand, RatePair>> = {
  'under-1': [5.4, 9.2],
  '1-5': [9.0, 13.4],
  '6-10': [12.0, 16.6],
  '11-15': [15.2, 21.9],
  '16-60': [15.9, 22.0],
  '61-plus': [13.1, 16.8],
};

/** Lower end of the range: Indian adults are lighter than the US sample, so scale the mean down to 0.85. */
export const IR_SCALE_LOW = 0.85;

/** Berkeley Earth's rule of thumb: a 24-hour PM2.5 average of 22 µg/m³ is roughly one cigarette a day. Rough, mortality-based. */
export const CIGARETTE_UGM3 = 22;
