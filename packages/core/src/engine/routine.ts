/**
 * The routine planner: for each outing on each day, the start time and way of travelling that
 * minimise what the people on it inhale, without more emissions or much more time.
 *
 * Responsibility: enumerate every candidate (a start every 30 minutes inside a flexible window, a
 * feasible mode when the family can change it), price each (routine-candidates.ts) in dose per
 * person, street PM2.5, CO2, minutes and rupees, and choose: the lowest dose subject to emissions no higher than today's and at
 * most 20 extra minutes; a tie goes to lower emissions, then to the start closest to now. A gain
 * under 2% counts as no change (the forecast's own error is larger). Mask advice follows the
 * suggested time, after time and mode. Boundary: pure; the chosen `Decision` carries up to four
 * alternatives (the best start of each other mode, constraints ignored) so "Why this?" can show
 * what was weighed, and the same table feeds the swap catalogue.
 */
import { MODE_EMISSION, TRIP_SOURCE_IDS } from '../domain/emissions/modes.js';
import { PERCENT } from '../domain/units.js';
import { roundTo } from '../format.js';
import { roundRange } from '../range.js';
import { clockOf, MINUTES_PER_HOUR, minutesOfDay, type Range } from '../schemas/common.js';
import type { Routine } from '../schemas/household.js';
import { MAX_ALTERNATIVES } from '../schemas/limits.js';
import type { Decision, RoutineOption } from '../schemas/plan.js';
import {
  type Candidate,
  EPS,
  evaluate,
  pickBest,
  type PricingInput,
} from './routine-candidates.js';
import { feasibleModes, maskFor, recordMask, startTimes } from './routine-options.js';
import type { TraceLog } from './trace.js';
import { dayOffsetHours, meanOver } from './windows.js';

/** More than this many extra minutes is a different outing, not a swap. */
const MAX_EXTRA_MIN = 20;
/** A saving below this share of the dose is within the forecast's own error: leave the outing alone. */
const MIN_GAIN = 0.02;

export interface RoutineDayInput extends PricingInput {
  /** The hourly AQI estimate over the plan hours (the mask advice reads it). */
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
  const how = [
    moved ? `moving to ${clockOf(suggested.startMin)}` : '',
    changed ? `going ${MODE_EMISSION[suggested.mode].label}` : '',
  ]
    .filter((part) => part !== '')
    .join(' and ');
  const pct = Math.round(((current.dose.mid - suggested.dose.mid) / current.dose.mid) * PERCENT);
  return `${routine.label}: ${how} breathes about ${pct}% less (dose ${Math.round(current.dose.mid)} → ${Math.round(suggested.dose.mid)} µg).`;
}

/**
 * The candidate to offer: the lowest dose with no more emissions and at most MAX_EXTRA_MIN extra
 * minutes, kept only when it saves at least MIN_GAIN of the dose; otherwise the current outing.
 */
function chooseSuggested(
  all: readonly Candidate[],
  current: Candidate,
  currentStart: number,
): Candidate {
  const allowed = all.filter(
    (c) =>
      c.extraMinutes <= MAX_EXTRA_MIN &&
      c.emission.pm25G.mid <= current.emission.pm25G.mid + EPS &&
      c.emission.co2Kg.mid <= current.emission.co2Kg.mid + EPS,
  );
  const best = pickBest(allowed, currentStart);
  return best !== undefined && best.dose.mid <= current.dose.mid * (1 - MIN_GAIN) ? best : current;
}

/** The best start of each mode, constraints ignored, best dose first: what "Why this?" weighs. */
function bestPerMode(all: readonly Candidate[], currentStart: number): Candidate[] {
  return [...new Set(all.map((c) => c.mode))]
    .flatMap(
      (mode) =>
        pickBest(
          all.filter((c) => c.mode === mode),
          currentStart,
        ) ?? [],
    )
    .sort((a, b) => a.dose.mid - b.dose.mid);
}

/** Records the decision and the numbers behind it in the trace; returns the entry's id. */
function recordDecision(
  input: RoutineDayInput,
  current: Candidate,
  suggested: Candidate,
  reason: string,
): string {
  const { routine, day, people } = input;
  return input.trace.add({
    id: `d-${routine.id}-${day}`,
    rule: reason,
    inputs: [
      { label: 'Outing', value: routine.label },
      {
        label: 'PM2.5 over the outing, now and suggested',
        value: `${roundTo(current.ambient, 0)} and ${roundTo(suggested.ambient, 0)} µg/m³ (calibrated)`,
      },
      { label: 'Extra minutes', value: String(suggested.extraMinutes) },
      { label: 'Street PM2.5 added', value: `${roundTo(suggested.emission.pm25G.mid, 2)} g` },
      { label: 'People', value: String(people.length) },
    ],
    formula: `dose = Σ hours C × ratio × breathing rate; lowest dose with no more emissions and at most ${MAX_EXTRA_MIN} extra minutes, gains under ${MIN_GAIN * PERCENT}% ignored`,
    sourceIds: [...TRIP_SOURCE_IDS, 'openmeteo-aq'],
    grade: 'B',
  });
}

/** A person's share of a candidate's dose, rounded for display. */
function personDose(candidate: Candidate, personId: string): Range {
  return roundRange(
    candidate.people.find((p) => p.personId === personId)?.outing.exposure.dose ?? candidate.dose,
    0,
  );
}

/**
 * Plans one outing on one day: undefined when the forecast does not cover the outing.
 * @example
 * planRoutineDay(input)?.decision.suggested.start; // '15:00'
 */
export function planRoutineDay(input: RoutineDayInput): RoutineDayResult | undefined {
  const { routine, people, day } = input;
  const currentStart = minutesOfDay(routine.start);
  const current = evaluate(input, currentStart, routine.mode);
  if (current === undefined) return undefined;
  const all = feasibleModes(routine, people, input.metro)
    .flatMap((mode) => startTimes(routine).map((start) => evaluate(input, start, mode)))
    .filter((candidate): candidate is Candidate => candidate !== undefined);
  const suggested = chooseSuggested(all, current, currentStart);
  const byMode = bestPerMode(all, currentStart);
  const aqiMean =
    meanOver(
      input.aqi,
      dayOffsetHours(day) * MINUTES_PER_HOUR + suggested.startMin,
      suggested.minutes,
    ) ?? 0;
  const reason = reasonOf(routine, current, suggested);
  const mask = maskFor(people, aqiMean, suggested.mode);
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
    alternatives: byMode
      .filter((c) => c.mode !== suggested.mode)
      .slice(0, MAX_ALTERNATIVES)
      .map(toOption),
    unchanged: suggested === current,
    mask,
    reason,
    traceIds: [
      recordDecision(input, current, suggested, reason),
      ...recordMask({
        trace: input.trace,
        id: `m-${routine.id}-${day}`,
        people,
        aqiMean,
        advice: mask,
      }),
    ],
  };
  return { decision, current, suggested, byMode };
}
