/**
 * Pricing the options for one outing: each start and mode becomes a Candidate with its dose,
 * emissions and fare, and candidates are compared on dose, then emissions, then closeness.
 *
 * Responsibility: turn a start and a mode into the outing's minutes, the air over it, each
 * person's exposure, the trip's street emissions and its fare, and pick the best of a set.
 * Boundary: pure; routine.ts decides which candidate the family is offered.
 */
import { ROUTINE_KIND_DEFAULTS } from '../domain/exposure/routine-kinds.js';
import { sumRanges } from '../range.js';
import { MINUTES_PER_DAY, MINUTES_PER_HOUR, type PlanDay, type Range } from '../schemas/common.js';
import type { Person, Routine, TravelMode } from '../schemas/household.js';
import { MIN_DURATION_MIN } from '../schemas/limits.js';
import type { PersonOuting } from './doses.js';
import { tripEmission, tripFareInr, travelMinutes, type TripEmission } from './emissions.js';
import { outingExposure } from './exposure.js';
import { dayOffsetHours, meanOver } from './windows.js';

/** Differences smaller than this share of the dose are ties, not preferences. */
export const EPS = 1e-9;

/** One start and mode, priced. */
export interface Candidate {
  readonly startMin: number;
  readonly mode: TravelMode;
  readonly minutes: number;
  readonly extraMinutes: number;
  readonly ambient: number;
  readonly people: readonly { readonly personId: string; readonly outing: PersonOuting }[];
  readonly dose: Range;
  readonly emission: TripEmission;
  readonly costInr: number | null;
}

/** What pricing needs: the outing, the people on it, the day and the calibrated hourly PM2.5. */
export interface PricingInput {
  readonly routine: Routine;
  readonly people: readonly Person[];
  readonly day: PlanDay;
  readonly pm: readonly number[];
}

/** Prices one start and mode, or undefined when it leaves the day or the forecast. */
export function evaluate(
  input: PricingInput,
  startMin: number,
  mode: TravelMode,
): Candidate | undefined {
  const { routine, people } = input;
  const extra =
    mode === routine.mode
      ? 0
      : Math.round(
          travelMinutes(mode, routine.distanceKm) - travelMinutes(routine.mode, routine.distanceKm),
        );
  const minutes = routine.durationMin + extra;
  if (minutes < MIN_DURATION_MIN || startMin + minutes > MINUTES_PER_DAY) return undefined;
  const ambient = meanOver(
    input.pm,
    dayOffsetHours(input.day) * MINUTES_PER_HOUR + startMin,
    minutes,
  );
  if (ambient === undefined) return undefined;
  const profile = ROUTINE_KIND_DEFAULTS[routine.kind];
  const stayLevel = profile.trip ? null : profile.level;
  const shares = people.map((person) => ({
    personId: person.id,
    outing: {
      startMin,
      minutes,
      exposure: outingExposure({ mode, minutes, stayLevel, ageBand: person.ageBand, ambient }),
    },
  }));
  return {
    startMin,
    mode,
    minutes,
    extraMinutes: extra,
    ambient,
    people: shares,
    dose: sumRanges(shares.map((share) => share.outing.exposure.dose)),
    emission: tripEmission(mode, routine.distanceKm, people.length),
    costInr: profile.trip ? tripFareInr(mode, routine.distanceKm, people.length) : null,
  };
}

/** The better of two candidates: lower dose, then lower emissions, then closer to the current start. */
function isBetter(a: Candidate, b: Candidate, currentStart: number): boolean {
  const steps = [
    b.dose.mid - a.dose.mid,
    b.emission.pm25G.mid - a.emission.pm25G.mid,
    b.emission.co2Kg.mid - a.emission.co2Kg.mid,
    Math.abs(b.startMin - currentStart) - Math.abs(a.startMin - currentStart),
  ];
  const decisive = steps.find((step) => Math.abs(step) > EPS * Math.max(1, b.dose.mid));
  return decisive !== undefined && decisive > 0;
}

export function pickBest(
  candidates: readonly Candidate[],
  currentStart: number,
): Candidate | undefined {
  return candidates.reduce<Candidate | undefined>(
    (best, next) => (best === undefined || isBetter(next, best, currentStart) ? next : best),
    undefined,
  );
}
