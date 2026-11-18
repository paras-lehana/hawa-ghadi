/**
 * The routine planner: for each outing on each day, the start time and way of travelling that
 * minimise what the people on it inhale, without more emissions or much more time.
 *
 * Responsibility: enumerate every candidate (a start every 30 minutes inside a flexible window, a
 * feasible mode when the family can change it), price each in dose per person, street PM2.5, CO2,
 * minutes and rupees, and choose: the lowest dose subject to emissions no higher than today's and at
 * most 20 extra minutes; a tie goes to lower emissions, then to the start closest to now. A gain
 * under 2% counts as no change (the forecast's own error is larger). Mask advice follows the
 * suggested time, after time and mode. Boundary: pure; the chosen `Decision` carries up to four
 * alternatives (the best start of each other mode, constraints ignored) so "Why this?" can show
 * what was weighed, and the same table feeds the swap catalogue.
 */
import { MODE_EMISSION } from '../domain/emissions/modes.js';
import {
  MASK_AQI_STEPS,
  MASK_LEVELS,
  SENSITIVE_BANDS,
  UNMASKABLE_BANDS,
  type MaskAdvice,
} from '../domain/exposure/masks.js';
import {
  CANDIDATE_MODES,
  CYCLE_AGE_BANDS,
  MODE_MAX_KM,
  ROUTINE_KIND_DEFAULTS,
  TWO_WHEELER_EXCLUDED_BANDS,
} from '../domain/exposure/routine-kinds.js';
import { clockOf } from '../dates.js';
import { roundTo } from '../format.js';
import { MINUTES_PER_DAY, MINUTES_PER_HOUR, minutesOfDay, type PlanDay, type Range } from '../schemas/common.js';
import type { Person, Routine, TravelMode } from '../schemas/household.js';
import { MIN_DURATION_MIN } from '../schemas/limits.js';
import type { Decision, RoutineOption } from '../schemas/plan.js';
import { tripEmission, tripFareInr, travelMinutes, type TripEmission } from './emissions.js';
import { outingExposure } from './exposure.js';
import type { PersonOuting } from './doses.js';
import { roundRange, sumRanges } from '../range.js';
import type { TraceLog } from './trace.js';
import { dayOffsetHours, meanOver } from './windows.js';

/** More than this many extra minutes is a different outing, not a swap. */
const MAX_EXTRA_MIN = 20;
/** A saving below this share of the dose is within the forecast's own error: leave the outing alone. */
const MIN_GAIN = 0.02;
/** Candidate starts step by this many minutes. */
const START_STEP_MIN = 30;
const EPS = 1e-9;
const PCT = 100;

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

export interface RoutineDayInput {
  readonly routine: Routine;
  readonly people: readonly Person[];
  readonly day: PlanDay;
  /** Calibrated hourly PM2.5 and the hourly AQI estimate over the plan hours. */
  readonly pm: readonly number[];
  readonly aqi: readonly number[];
  /** A metro line is within reach of the place. */
  readonly metro: boolean;
  readonly trace: TraceLog;
}

export interface RoutineDayResult {
  readonly decision: Decision;
  readonly current: Candidate;
  readonly suggested: Candidate;
  /** The best start of each mode, constraints ignored, best dose first. */
  readonly byMode: readonly Candidate[];
}

/** Whether one mode suits the distance, the people and the city. */
function modeAllowed(mode: TravelMode, distanceKm: number, people: readonly Person[], metro: boolean): boolean {
  if (distanceKm > (MODE_MAX_KM[mode] ?? Number.POSITIVE_INFINITY)) return false;
  if (mode === 'metro') return metro;
  if (mode === 'cycle') return people.every((p) => CYCLE_AGE_BANDS.includes(p.ageBand));
  if (mode === 'two-wheeler') return people.every((p) => !TWO_WHEELER_EXCLUDED_BANDS.includes(p.ageBand));
  return true;
}

/**
 * Modes the planner may use for an outing: only the current one when the family cannot change it,
 * it is not a trip, or it has no distance; otherwise every feasible mode.
 * @example
 * feasibleModes(routine, people, true); // ['on-foot', 'two-wheeler', 'bus', 'metro', …]
 */
export function feasibleModes(routine: Routine, people: readonly Person[], metro: boolean): TravelMode[] {
  const fixed = !routine.modeCanChange || routine.distanceKm <= 0 || !ROUTINE_KIND_DEFAULTS[routine.kind].trip;
  if (fixed) return [routine.mode];
  const allowed = CANDIDATE_MODES.filter((mode) => modeAllowed(mode, routine.distanceKm, people, metro));
  return allowed.includes(routine.mode) ? allowed : [routine.mode, ...allowed];
}

/** Start minutes to try: the current one, plus every 30 minutes across a flexible window. */
function startTimes(routine: Routine): number[] {
  const current = minutesOfDay(routine.start);
  if (routine.timing.kind === 'fixed') return [current];
  const starts = new Set([current]);
  for (let at = minutesOfDay(routine.timing.earliest); at <= minutesOfDay(routine.timing.latest); at += START_STEP_MIN) {
    starts.add(at);
  }
  return [...starts].sort((a, b) => a - b);
}

/** Prices one start and mode, or undefined when it leaves the day or the forecast. */
function evaluate(input: RoutineDayInput, startMin: number, mode: TravelMode): Candidate | undefined {
  const { routine, people } = input;
  const extra = mode === routine.mode ? 0 : Math.round(travelMinutes(mode, routine.distanceKm) - travelMinutes(routine.mode, routine.distanceKm));
  const minutes = routine.durationMin + extra;
  if (minutes < MIN_DURATION_MIN || startMin + minutes > MINUTES_PER_DAY) return undefined;
  const ambient = meanOver(input.pm, dayOffsetHours(input.day) * MINUTES_PER_HOUR + startMin, minutes);
  if (ambient === undefined) return undefined;
  const profile = ROUTINE_KIND_DEFAULTS[routine.kind];
  const stayLevel = profile.trip ? null : profile.level;
  const shares = people.map((person) => ({
    personId: person.id,
    outing: { startMin, minutes, exposure: outingExposure({ mode, minutes, stayLevel, ageBand: person.ageBand, ambient }) },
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

function pickBest(candidates: readonly Candidate[], currentStart: number): Candidate | undefined {
  return candidates.reduce<Candidate | undefined>(
    (best, next) => (best === undefined || isBetter(next, best, currentStart) ? next : best),
    undefined,
  );
}

/** Mask advice for the people on an outing at the mean hourly AQI over it. */
function maskFor(people: readonly Person[], aqiMean: number, mode: TravelMode): MaskAdvice {
  const steps = MASK_AQI_STEPS.filter((limit) => aqiMean > limit).length;
  const sensitive = people.some((p) => SENSITIVE_BANDS.includes(p.ageBand) || p.conditions.length > 0);
  const advice = MASK_LEVELS[sensitive ? 'sensitive' : 'general'][steps] ?? 'avoid-outing';
  const noRespirator = people.some((p) => UNMASKABLE_BANDS.includes(p.ageBand));
  if (advice !== 'n95-recommended' && advice !== 'n95-strongly') return advice;
  // A shut car with the AC on recirculation is the protection (NCDC); otherwise a child no respirator fits stays in.
  if (mode === 'car-closed-ac') return 'none-needed';
  return noRespirator ? 'avoid-outing' : advice;
}

function toOption(candidate: Candidate): RoutineOption {
  const { emission } = candidate;
  return {
    start: clockOf(candidate.startMin),
    mode: candidate.mode,
    meanPm25: roundTo(candidate.ambient, 1),
    doseUg: roundRange(candidate.dose, 0),
    emitPm25G: roundRange(emission.pm25G, 3),
    emitCo2Kg: roundRange(emission.co2Kg, 3),
    extraMinutes: candidate.extraMinutes,
    costInr: candidate.costInr === null ? null : Math.round(candidate.costInr),
  };
}

function reasonOf(routine: Routine, current: Candidate, suggested: Candidate): string {
  if (suggested === current) {
    return `${routine.label}: keep ${clockOf(current.startMin)} ${MODE_EMISSION[current.mode].label}; no cleaner start or mode fits within ${MAX_EXTRA_MIN} extra minutes and no more emissions.`;
  }
  const moved = suggested.startMin !== current.startMin;
  const changed = suggested.mode !== current.mode;
  const how = [moved ? `moving to ${clockOf(suggested.startMin)}` : '', changed ? `going ${MODE_EMISSION[suggested.mode].label}` : '']
    .filter((part) => part !== '')
    .join(' and ');
  const pct = Math.round(((current.dose.mid - suggested.dose.mid) / current.dose.mid) * PCT);
  return `${routine.label}: ${how} breathes about ${pct}% less (dose ${Math.round(current.dose.mid)} → ${Math.round(suggested.dose.mid)} µg).`;
}

/**
 * Plans one outing on one day: undefined when the forecast does not cover the outing.
 * @example
 * planRoutineDay(input)?.decision.suggested.start; // '15:00'
 */
export function planRoutineDay(input: RoutineDayInput): RoutineDayResult | undefined {
  const { routine, people, day, trace } = input;
  const currentStart = minutesOfDay(routine.start);
  const current = evaluate(input, currentStart, routine.mode);
  if (current === undefined) return undefined;
  const all = feasibleModes(routine, people, input.metro)
    .flatMap((mode) => startTimes(routine).map((start) => evaluate(input, start, mode)))
    .filter((candidate): candidate is Candidate => candidate !== undefined);
  const allowed = all.filter(
    (c) =>
      c.extraMinutes <= MAX_EXTRA_MIN &&
      c.emission.pm25G.mid <= current.emission.pm25G.mid + EPS &&
      c.emission.co2Kg.mid <= current.emission.co2Kg.mid + EPS,
  );
  const best = pickBest(allowed, currentStart);
  const worthIt = best !== undefined && best.dose.mid <= current.dose.mid * (1 - MIN_GAIN);
  const suggested = worthIt ? best : current;
  const byMode = [...new Set(all.map((c) => c.mode))]
    .flatMap((mode) => pickBest(all.filter((c) => c.mode === mode), currentStart) ?? [])
    .sort((a, b) => a.dose.mid - b.dose.mid);
  const aqiMean = meanOver(input.aqi, dayOffsetHours(day) * MINUTES_PER_HOUR + suggested.startMin, suggested.minutes) ?? 0;
  const reason = reasonOf(routine, current, suggested);
  const id = trace.add({
    id: `d-${routine.id}-${day}`,
    rule: reason,
    inputs: [
      { label: 'Outing', value: routine.label },
      { label: 'PM2.5 over the outing, now and suggested', value: `${roundTo(current.ambient, 0)} and ${roundTo(suggested.ambient, 0)} µg/m³ (calibrated)` },
      { label: 'Extra minutes', value: String(suggested.extraMinutes) },
      { label: 'Street PM2.5 added', value: `${roundTo(suggested.emission.pm25G.mid, 2)} g` },
      { label: 'People', value: String(people.length) },
    ],
    formula: `dose = Σ hours C × ratio × breathing rate; lowest dose with no more emissions and at most ${MAX_EXTRA_MIN} extra minutes, gains under ${MIN_GAIN * PCT}% ignored`,
    sourceIds: ['epa-efh', 'goel-2015', 'teri-arai', 'goel-guttikunda', 'uba-emep', 'openmeteo-aq'],
    grade: 'B',
  });
  const personDose = (candidate: Candidate, personId: string): Range =>
    roundRange(candidate.people.find((p) => p.personId === personId)?.outing.exposure.dose ?? candidate.dose, 0);
  const decision: Decision = {
    routineId: routine.id,
    day,
    current: toOption(current),
    suggested: toOption(suggested),
    perPerson: people.map((person) => ({
      personId: person.id,
      currentUg: personDose(current, person.id),
      suggestedUg: personDose(suggested, person.id),
    })),
    alternatives: byMode.filter((c) => c.mode !== suggested.mode).slice(0, 4).map(toOption),
    unchanged: suggested === current,
    mask: maskFor(people, aqiMean, suggested.mode),
    reason,
    traceIds: [id],
  };
  return { decision, current, suggested, byMode };
}
