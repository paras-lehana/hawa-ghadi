/**
 * What a trip adds to the street, how long it takes and what it costs.
 *
 * Responsibility: street PM2.5 (tailpipe + tyre and brake wear + road dust scaled by vehicle
 * mass) and CO2 for one trip, as ranges. A private vehicle (own car, scooter) carries the whole
 * vehicle-km; a shared one (auto, bus, school bus) carries a per-passenger share times the people
 * on board; the metro's factor is already per passenger and has no street PM2.5; walking and
 * cycling add none. Also the minutes a trip takes (distance over speed plus the walk and wait at
 * a stop) and the one-way fare or fuel in rupees. Boundary: pure, factors from the domain.
 */
import {
  FLEET_MEAN_MASS_T,
  MODE_EMISSION,
  ROAD_DUST_G_PER_VKM,
} from '../domain/emissions/modes.js';
import { G_PER_KG } from '../domain/units.js';
import { MINUTES_PER_HOUR, type Range } from '../schemas/common.js';
import type { TravelMode } from '../schemas/household.js';
import { rangeOf, type RangePick } from '../range.js';

export interface TripEmission {
  /** PM2.5 added to the street (g), exhaust plus road dust and wear. */
  readonly pm25G: Range;
  readonly co2Kg: Range;
}

/** How many vehicle-km's worth of emissions the trip carries: all of it, a share per person, or none. */
function shareOf(mode: TravelMode, people: number): number {
  const { basis, occupancy } = MODE_EMISSION[mode];
  if (basis === 'none') return 0;
  return basis === 'vehicle' ? 1 : people / occupancy;
}

/**
 * Street PM2.5 and CO2 of one trip of `km` for `people` travellers.
 * @example
 * tripEmission('car-windows-open', 10, 1).pm25G.mid; // about 0.7
 */
export function tripEmission(mode: TravelMode, km: number, people: number): TripEmission {
  const factors = MODE_EMISSION[mode];
  const share = shareOf(mode, people);
  const pm25PerKm = (pick: RangePick): number =>
    factors.exhaustG[pick] +
    factors.tyreBrakeG +
    (ROAD_DUST_G_PER_VKM[pick] * factors.massT) / FLEET_MEAN_MASS_T;
  return {
    pm25G: rangeOf((pick) => km * pm25PerKm(pick) * share),
    co2Kg: rangeOf((pick) => (km * factors.co2G[pick] * share) / G_PER_KG),
  };
}

/**
 * Minutes a trip of `km` takes: riding at the mode's measured speed plus the walk and wait.
 * @example
 * travelMinutes('metro', 12); // about 37.5
 */
export function travelMinutes(mode: TravelMode, km: number): number {
  const { speedKmh, accessMin } = MODE_EMISSION[mode];
  return (km / speedKmh) * MINUTES_PER_HOUR + accessMin;
}

/**
 * One-way fare or fuel in ₹ for the group; null where the mode has no price (a school-bus subscription).
 * @example
 * tripFareInr('auto', 5, 3); // 30 + (5 - 1.5) * 11 = 68.5
 */
export function tripFareInr(mode: TravelMode, km: number, people: number): number | null {
  const fare = MODE_EMISSION[mode].fare;
  if (fare === null) return null;
  const amount = Math.min(
    fare.max ?? Number.POSITIVE_INFINITY,
    fare.base + Math.max(0, km - fare.baseKm) * fare.perKm,
  );
  return fare.perPerson === true ? amount * people : amount;
}
