/**
 * Exposure while travelling: the ratio of in-vehicle to ambient PM2.5 for each way of moving.
 *
 * Responsibility: the Delhi on-road measurements of Goel et al. 2015 (11 microenvironments, 8.1 km
 * arterial route) and Apte et al. 2011 (auto-rickshaws), one row per travel mode: the winter ratio
 * for ambient above 150 µg/m³, the mild-day mean, the range, and how hard the traveller breathes.
 * Boundary: data only. Two findings shape the engine: an AC bus is no cleaner than an open bus
 * (doors open at stops), and the open-mode excess shrinks as the haze thickens (1.6 below 100
 * µg/m³, 1.0 above 300), so in heavy smog timing matters more than mode. Grade A for the ratios,
 * D for the choice of row per mode; the metro rests on only five tours.
 */
import type { TravelMode } from '../../schemas/household.js';
import type { ActivityLevel } from './inhalation.js';

/** Above this ambient PM2.5 (µg/m³) the winter ratios apply; below it the milder overall ones. */
export const HEAVY_SMOG_UGM3 = 150;

export interface ModeExposure {
  /** Lowest ratio seen (best case). */
  readonly low: number;
  /** Ratio in heavy smog (ambient above 150 µg/m³). */
  readonly winter: number;
  /** Ratio on a cleaner day (overall mean). */
  readonly mild: number;
  /** Highest ratio seen (worst case). */
  readonly high: number;
  /** How hard the traveller breathes in this mode. */
  readonly level: ActivityLevel;
}

export const MODE_EXPOSURE: Readonly<Record<TravelMode, ModeExposure>> = {
  'on-foot': { low: 1.2, winter: 1.2, mild: 1.6, high: 1.6, level: 'moderate' },
  cycle: { low: 1.1, winter: 1.1, mild: 1.2, high: 1.2, level: 'high' },
  'two-wheeler': { low: 1.0, winter: 1.0, mild: 1.7, high: 1.7, level: 'light' },
  auto: { low: 1.2, winter: 1.3, mild: 1.5, high: 1.5, level: 'sedentary' },
  'car-windows-open': { low: 1.1, winter: 1.1, mild: 1.4, high: 1.4, level: 'sedentary' },
  'car-closed-ac': { low: 0.5, winter: 0.5, mild: 0.5, high: 0.5, level: 'sedentary' },
  bus: { low: 1.2, winter: 1.2, mild: 1.3, high: 1.4, level: 'sedentary' },
  metro: { low: 0.5, winter: 0.8, mild: 0.9, high: 0.9, level: 'sedentary' },
  'school-bus': { low: 1.2, winter: 1.2, mild: 1.3, high: 1.4, level: 'sedentary' },
};

/** Waiting at a stop or walking to a station is light activity at the on-foot ratio. */
export const ACCESS_LEVEL: ActivityLevel = 'light';
