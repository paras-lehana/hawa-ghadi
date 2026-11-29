/**
 * Emission, speed and fare factors for every way of travelling.
 *
 * Responsibility: one row per `TravelMode` for the emissions engine (street PM2.5 and CO2 per
 * kilometre) and the routine planner (speed, access time, fare), with the trade-off a family
 * should hear. Boundary: data only; sources in research 03. PM2.5 per vehicle-km is exhaust (ARAI
 * via TERI-ARAI 2018; Goel and Guttikunda 2015 as the high end) plus tyre and brake wear (EMEP/EEA
 * via UBA) plus road dust, which is most of a modern car's street PM2.5 and is scaled by vehicle
 * mass from the fleet figure (IIT Kanpur and TERI-ARAI differ about 5x, so the range is wide;
 * grade D). CO2 is tank-to-wheel from fuel economy; the metro figure is per passenger-km with
 * stations included (grade C/D, the source table is no longer online). Speeds are Goel et al. 2015.
 */
import { ZERO_RANGE } from '../../range.js';
import type { Range } from '../../schemas/common.js';
import type { TravelMode } from '../../schemas/household.js';

/** 'vehicle': the whole vehicle-km is the family's (own car or scooter). 'passenger': a share per person. 'none': no tailpipe. */
export type EmissionBasis = 'vehicle' | 'passenger' | 'none';

export interface Fare {
  /** ₹ for the first `baseKm`. */
  readonly base: number;
  readonly baseKm: number;
  /** ₹ per km after that. */
  readonly perKm: number;
  /** Highest fare, where one exists. */
  readonly max?: number;
  /** True where every traveller pays (bus, metro); false where one fare or one tank covers the group. */
  readonly perPerson?: boolean;
}

export interface ModeEmission {
  /** Tailpipe PM2.5 per vehicle-km (g). */
  readonly exhaustG: Range;
  /** Tyre and brake PM2.5 per vehicle-km (g). */
  readonly tyreBrakeG: number;
  /** Vehicle mass (t) that scales road dust. */
  readonly massT: number;
  /** CO2 per vehicle-km (g); per passenger-km for the metro. */
  readonly co2G: Range;
  readonly basis: EmissionBasis;
  /** People sharing one vehicle-km under 'passenger' basis (1 where the factor is already per passenger). */
  readonly occupancy: number;
  readonly speedKmh: number;
  /** Minutes walking to and waiting for the vehicle (10 walk and 5 wait for bus and metro; Goel 2015). */
  readonly accessMin: number;
  readonly fare: Fare | null;
  /** How the mode reads in a sentence ("by scooter"). */
  readonly label: string;
  /** The trade-off worth saying out loud (empty when none). */
  readonly note: string;
}

const FREE: Fare = { base: 0, baseKm: 0, perKm: 0 };
/** A petrol car in Delhi traffic: tailpipe PM2.5 is tiny (0.002 g/km), CO2 145 g/km at 15.5 km/L, fuel about ₹6.6/km. */
const CAR_EXHAUST: Range = { low: 0.001, mid: 0.002, high: 0.05 };
const CAR_CO2: Range = { low: 110, mid: 145, high: 200 };
const CAR_FUEL: Fare = { base: 0, baseKm: 0, perKm: 6.6 };
/** Buses average about 32 people along the route (our estimate from ridership and bus-km; grade D). */
const BUS_OCCUPANCY = 32;

export const MODE_EMISSION: Readonly<Record<TravelMode, ModeEmission>> = {
  'on-foot': {
    exhaustG: ZERO_RANGE,
    tyreBrakeG: 0,
    massT: 0,
    co2G: ZERO_RANGE,
    basis: 'none',
    occupancy: 1,
    speedKmh: 4,
    accessMin: 0,
    fare: FREE,
    label: 'on foot',
    note: '',
  },
  cycle: {
    exhaustG: ZERO_RANGE,
    tyreBrakeG: 0,
    massT: 0,
    co2G: ZERO_RANGE,
    basis: 'none',
    occupancy: 1,
    speedKmh: 17,
    accessMin: 0,
    fare: FREE,
    label: 'by cycle',
    note: 'Cycling breathes in several times more air per km than a scooter, so pick the cleanest hour.',
  },
  'two-wheeler': {
    exhaustG: { low: 0.001, mid: 0.003, high: 0.025 },
    tyreBrakeG: 0.0034,
    massT: 0.15,
    co2G: { low: 32, mid: 45, high: 60 },
    basis: 'vehicle',
    occupancy: 1,
    speedKmh: 24,
    accessMin: 0,
    fare: { base: 0, baseKm: 0, perKm: 2 },
    label: 'by scooter or bike',
    note: '',
  },
  auto: {
    exhaustG: { low: 0.005, mid: 0.02, high: 0.041 },
    tyreBrakeG: 0.004,
    massT: 0.5,
    co2G: { low: 100, mid: 108, high: 125 },
    basis: 'passenger',
    occupancy: 1.8,
    speedKmh: 22,
    accessMin: 0,
    fare: { base: 30, baseKm: 1.5, perKm: 11 },
    label: 'by auto-rickshaw',
    note: 'CNG is not low-NOx: real-world BS-VI CNG autos in Delhi emit about 0.41 g NOx per km.',
  },
  'car-windows-open': {
    exhaustG: CAR_EXHAUST,
    tyreBrakeG: 0.0074,
    massT: 1.2,
    co2G: CAR_CO2,
    basis: 'vehicle',
    occupancy: 1,
    speedKmh: 20,
    accessMin: 0,
    fare: CAR_FUEL,
    label: 'by car with the windows open',
    note: 'Road dust, not the tailpipe, is most of a car’s street PM2.5 per km.',
  },
  'car-closed-ac': {
    exhaustG: CAR_EXHAUST,
    tyreBrakeG: 0.0074,
    massT: 1.2,
    co2G: CAR_CO2,
    basis: 'vehicle',
    occupancy: 1,
    speedKmh: 20,
    accessMin: 0,
    fare: CAR_FUEL,
    label: 'by car, windows shut and AC on recirculation',
    note: 'Windows shut with the AC on recirculation is the one road mode cleaner than the street (about half).',
  },
  bus: {
    exhaustG: { low: 0.01, mid: 0.02, high: 0.18 },
    tyreBrakeG: 0.0316,
    massT: 12,
    co2G: { low: 770, mid: 870, high: 1080 },
    basis: 'passenger',
    occupancy: BUS_OCCUPANCY,
    speedKmh: 17,
    accessMin: 15,
    fare: { base: 15, baseKm: 0, perKm: 0, perPerson: true },
    label: 'by bus',
    note: 'A bus looks dirty per bus-km and clean per passenger; an AC bus is no cleaner to sit in than an open one.',
  },
  metro: {
    exhaustG: ZERO_RANGE,
    tyreBrakeG: 0,
    massT: 0,
    co2G: { low: 28, mid: 43, high: 60 },
    basis: 'passenger',
    occupancy: 1,
    speedKmh: 32,
    accessMin: 15,
    fare: { base: 11, baseKm: 2, perKm: 1.77, max: 64, perPerson: true },
    label: 'by metro',
    note: 'No street PM2.5 and the fastest; on today’s grid its CO₂ per passenger-km is above a full bus’s.',
  },
  'school-bus': {
    exhaustG: { low: 0.3, mid: 0.48, high: 2.67 },
    tyreBrakeG: 0.0316,
    massT: 12,
    co2G: { low: 755, mid: 860, high: 1060 },
    basis: 'passenger',
    occupancy: BUS_OCCUPANCY,
    speedKmh: 17,
    accessMin: 0,
    fare: null,
    label: 'by school bus',
    note: '',
  },
};

/** Road-dust PM2.5 for the average Delhi vehicle (g/vkm): IIT Kanpur 0.12 and TERI-ARAI 0.025, central the geometric mean. */
export const ROAD_DUST_G_PER_VKM: Range = { low: 0.02, mid: 0.06, high: 0.14 };
/** Mean mass of Delhi traffic (t, by vehicle-km): the dust factor above is for this mass. */
export const FLEET_MEAN_MASS_T = 1.2;

/** Sources behind a trip's dose and emission numbers (breathing rates, in-transit exposure, emission factors), cited by every trip trace. */
export const TRIP_SOURCE_IDS: readonly string[] = [
  'epa-efh',
  'goel-2015',
  'teri-arai',
  'goel-guttikunda',
  'uba-emep',
];
