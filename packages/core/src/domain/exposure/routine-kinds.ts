/**
 * What each kind of outing is: a trip or an outing that stays in one place, how hard it is
 * breathing-wise, a sensible default, and which ways of travelling suit which distances and ages.
 *
 * Responsibility: the routine table the form fills new outings from and the routine planner
 * reads. Boundary: data only. Activity levels follow research 02 section 1.2 (grade D, from the
 * MET bands): brisk walking and play moderate, running and cycling high, riding a scooter light,
 * a seat in any vehicle sedentary. Distance limits are our judgement (grade D); days per week
 * are the usual calendar (school and office five days).
 */
import type { AgeBand, RoutineKind, TravelMode } from '../../schemas/household.js';
import type { ActivityLevel } from './inhalation.js';

export interface RoutineKindProfile {
  /** A trip is made by a mode and can change it; a stay (a walk, a game) is on foot in one place. */
  readonly trip: boolean;
  /** Breathing level for a stay; a trip takes the level of its mode. */
  readonly level: ActivityLevel;
  readonly durationMin: number;
  /** Mode a new outing of this kind starts with. */
  readonly mode: TravelMode;
  /** How many days of the week the outing happens, for the weekly ledger. */
  readonly daysPerWeek: number;
}

export const ROUTINE_KIND_DEFAULTS: Readonly<Record<RoutineKind, RoutineKindProfile>> = {
  'school-run': { trip: true, level: 'moderate', durationMin: 30, mode: 'on-foot', daysPerWeek: 5 },
  commute: { trip: true, level: 'sedentary', durationMin: 40, mode: 'bus', daysPerWeek: 5 },
  errand: { trip: true, level: 'light', durationMin: 25, mode: 'on-foot', daysPerWeek: 3 },
  walk: { trip: false, level: 'light', durationMin: 30, mode: 'on-foot', daysPerWeek: 7 },
  exercise: { trip: false, level: 'high', durationMin: 45, mode: 'on-foot', daysPerWeek: 5 },
  'outdoor-play': {
    trip: false,
    level: 'moderate',
    durationMin: 60,
    mode: 'on-foot',
    daysPerWeek: 7,
  },
  'outdoor-work': {
    trip: false,
    level: 'moderate',
    durationMin: 240,
    mode: 'on-foot',
    daysPerWeek: 6,
  },
};

/** Modes the planner may propose; the school bus is a service the family cannot simply choose. */
export const CANDIDATE_MODES: readonly TravelMode[] = [
  'on-foot',
  'cycle',
  'two-wheeler',
  'auto',
  'car-windows-open',
  'car-closed-ac',
  'bus',
  'metro',
];

/** Longest one-way trip that is sensible by this mode (km); modes not listed have no limit. */
export const MODE_MAX_KM: Readonly<Partial<Record<TravelMode, number>>> = {
  'on-foot': 2,
  cycle: 8,
  auto: 15,
};

/** Age bands that may ride a cycle on city roads. */
export const CYCLE_AGE_BANDS: readonly AgeBand[] = ['11-15', '16-60'];
/** Age bands that are not put on a two-wheeler as a pillion or rider. */
export const TWO_WHEELER_EXCLUDED_BANDS: readonly AgeBand[] = ['under-1', '1-5'];
