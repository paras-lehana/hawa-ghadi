/**
 * Inhaled dose of one person for one stretch of time.
 *
 * Responsibility: dose (µg) = ambient PM2.5 × the micro-environment ratio of the mode × the
 * breathing rate for age and activity × hours, with bus and metro trips split into the walk and
 * wait at the stop (light activity at the on-foot ratio) and the ride. Each scenario (low, mid,
 * high) uses its own ratio and breathing rate end to end. Masks are NOT folded in: they are advice
 * shown beside the dose. Boundary: pure; the exposure `expo` (µg·h/m³, ratio-weighted) is returned
 * alongside for the cigarette equivalence, which uses concentration, not inhaled mass.
 */
import { HOURS_PER_DAY } from '../dates.js';
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import {
  DAILY_INHALATION,
  INHALATION,
  IR_SCALE_LOW,
  type ActivityLevel,
} from '../domain/exposure/inhalation.js';
import {
  ACCESS_LEVEL,
  HEAVY_SMOG_UGM3,
  MODE_EXPOSURE,
} from '../domain/exposure/microenvironments.js';
import { MINUTES_PER_HOUR, type Range } from '../schemas/common.js';
import type { AgeBand, TravelMode } from '../schemas/household.js';
import { rangeOf, type RangePick } from '../range.js';

export interface OutingInput {
  readonly mode: TravelMode;
  readonly minutes: number;
  /** Breathing level for an outing that stays in one place; null for a trip (the mode decides). */
  readonly stayLevel: ActivityLevel | null;
  readonly ageBand: AgeBand;
  /** Mean calibrated ambient PM2.5 over the outing (µg/m³). */
  readonly ambient: number;
}

export interface Exposure {
  /** Inhaled PM2.5 (µg). */
  readonly dose: Range;
  /** Ratio-weighted concentration-hours at the middle scenario (µg·h/m³). */
  readonly expo: number;
}

/**
 * In-vehicle (or on-foot) PM2.5 over ambient for a mode: the winter ratio in heavy smog, the milder
 * overall one otherwise, widened to the measured low and high at the ends of the range.
 * @example
 * modeRatio('car-closed-ac', 200, 'mid'); // 0.5
 */
export function modeRatio(mode: TravelMode, ambient: number, pick: RangePick): number {
  const ratios = MODE_EXPOSURE[mode];
  const mid = ambient > HEAVY_SMOG_UGM3 ? ratios.winter : ratios.mild;
  if (pick === 'low') return Math.min(ratios.low, mid);
  return pick === 'high' ? Math.max(ratios.high, mid) : mid;
}

/** Breathing rate (m³/h) for an age band and activity: scaled mean, mean, 95th percentile. */
export function breathingRate(ageBand: AgeBand, level: ActivityLevel, pick: RangePick): number {
  const [mean, p95] = INHALATION[ageBand][level];
  if (pick === 'low') return mean * IR_SCALE_LOW;
  return pick === 'high' ? p95 : mean;
}

/** Background breathing rate (m³/h) for waking hours at home: the daily EPA volume over 24 hours. */
export function backgroundRate(ageBand: AgeBand, pick: RangePick): number {
  const [mean, p95] = DAILY_INHALATION[ageBand];
  const daily = pick === 'low' ? mean * IR_SCALE_LOW : pick === 'high' ? p95 : mean;
  return daily / HOURS_PER_DAY;
}

/** Dose and exposure of one outing at one scenario. */
function pickDose(input: OutingInput, pick: RangePick): { dose: number; expo: number } {
  const { mode, ageBand, ambient } = input;
  const access = Math.min(MODE_EMISSION[mode].accessMin, input.minutes);
  const ride = input.minutes - access;
  const level = input.stayLevel ?? MODE_EXPOSURE[mode].level;
  const walkRatio = modeRatio('on-foot', ambient, pick);
  const rideRatio = modeRatio(mode, ambient, pick);
  const hours = (minutes: number): number => minutes / MINUTES_PER_HOUR;
  return {
    dose:
      ambient * walkRatio * breathingRate(ageBand, ACCESS_LEVEL, pick) * hours(access) +
      ambient * rideRatio * breathingRate(ageBand, level, pick) * hours(ride),
    expo: ambient * (walkRatio * hours(access) + rideRatio * hours(ride)),
  };
}

/**
 * Dose range of one outing for one person, and its exposure at the middle scenario.
 * @example
 * outingExposure({ mode: 'on-foot', minutes: 45, stayLevel: 'moderate', ageBand: '16-60', ambient: 300 }).dose.mid; // about 440
 */
export function outingExposure(input: OutingInput): Exposure {
  return { dose: rangeOf((pick) => pickDose(input, pick).dose), expo: pickDose(input, 'mid').expo };
}
