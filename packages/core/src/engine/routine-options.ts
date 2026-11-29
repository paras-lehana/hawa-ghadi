/**
 * What the routine planner may try for one outing, and what mask advice follows from its air.
 *
 * Responsibility: the candidate modes (distance, age and city limits from the domain table), the
 * candidate start times (the current one plus every 30 minutes across a flexible window) and the
 * mask advice for the people on the outing at its mean hourly AQI, with the trace entry that cites
 * where that advice comes from. Boundary: pure; the planner in routine.ts prices and chooses, this
 * file only says which options exist.
 */
import {
  MASK_AQI_STEPS,
  MASK_LEVELS,
  MASK_SOURCE_IDS,
  SENSITIVE_BANDS,
  SENSITIVE_MASK_AQI,
  UNMASKABLE_BANDS,
  type MaskAdvice,
} from '../domain/exposure/masks.js';
import { roundTo } from '../format.js';
import {
  CANDIDATE_MODES,
  CYCLE_AGE_BANDS,
  MODE_MAX_KM,
  ROUTINE_KIND_DEFAULTS,
  TWO_WHEELER_EXCLUDED_BANDS,
} from '../domain/exposure/routine-kinds.js';
import { minutesOfDay } from '../schemas/common.js';
import type { Person, Routine, TravelMode } from '../schemas/household.js';
import type { TraceLog } from './trace.js';

/** Candidate starts step by this many minutes. */
const START_STEP_MIN = 30;

/** Sensitive by age band (CPCB and NCDC name children and older adults) or by any condition. */
const isSensitive = (person: Person): boolean =>
  SENSITIVE_BANDS.includes(person.ageBand) || person.conditions.length > 0;

/** Whether one mode suits the distance, the people and the city. */
function modeAllowed(
  mode: TravelMode,
  distanceKm: number,
  people: readonly Person[],
  metro: boolean,
): boolean {
  if (distanceKm > (MODE_MAX_KM[mode] ?? Number.POSITIVE_INFINITY)) return false;
  if (mode === 'metro') return metro;
  if (mode === 'cycle') return people.every((p) => CYCLE_AGE_BANDS.includes(p.ageBand));
  if (mode === 'two-wheeler')
    return people.every((p) => !TWO_WHEELER_EXCLUDED_BANDS.includes(p.ageBand));
  return true;
}

/**
 * Whether an outing may go another way: the family said its mode can change, it is a trip (not a
 * walk or a stay) and it covers a distance. The planner and the Ask guard share this one rule.
 * @example
 * canChangeMode({ ...routine, kind: 'commute', modeCanChange: true, distanceKm: 6 }); // true
 */
export function canChangeMode(routine: Routine): boolean {
  return (
    routine.modeCanChange && routine.distanceKm > 0 && ROUTINE_KIND_DEFAULTS[routine.kind].trip
  );
}

/**
 * Modes the planner may use for an outing: only the current one when its mode cannot change
 * (`canChangeMode`); otherwise every feasible mode.
 * @example
 * feasibleModes(routine, people, true); // ['on-foot', 'two-wheeler', 'bus', 'metro', …]
 */
export function feasibleModes(
  routine: Routine,
  people: readonly Person[],
  metro: boolean,
): TravelMode[] {
  if (!canChangeMode(routine)) return [routine.mode];
  const allowed = CANDIDATE_MODES.filter((mode) =>
    modeAllowed(mode, routine.distanceKm, people, metro),
  );
  return allowed.includes(routine.mode) ? allowed : [routine.mode, ...allowed];
}

/**
 * Start minutes to try: the current one, plus every 30 minutes across a flexible window.
 * @example
 * startTimes({ ...routine, start: '07:00', timing: { kind: 'flexible', earliest: '07:00', latest: '08:00' } }); // [420, 450, 480]
 */
export function startTimes(routine: Routine): number[] {
  const current = minutesOfDay(routine.start);
  if (routine.timing.kind === 'fixed') return [current];
  const starts = new Set([current]);
  for (
    let at = minutesOfDay(routine.timing.earliest);
    at <= minutesOfDay(routine.timing.latest);
    at += START_STEP_MIN
  ) {
    starts.add(at);
  }
  return [...starts].sort((a, b) => a - b);
}

/**
 * Mask advice for the people on an outing at the mean hourly AQI over it. In CPCB Moderate a
 * sensitive person gets an N95 recommended unless the outing has a child no respirator fits. A
 * shut car with the AC on recirculation is the protection (NCDC); otherwise above the NCDC trigger
 * a child no respirator fits stays in.
 * @example
 * maskFor(people, 250, 'on-foot'); // 'n95-recommended' for adults, 'n95-strongly' with a sensitive person
 * maskFor([dadi], 150, 'on-foot'); // 'n95-recommended' (CPCB Moderate names older adults and asthma)
 */
export function maskFor(people: readonly Person[], aqiMean: number, mode: TravelMode): MaskAdvice {
  const steps = MASK_AQI_STEPS.filter((limit) => aqiMean > limit).length;
  const sensitive = people.some(isSensitive);
  const noRespirator = people.some((p) => UNMASKABLE_BANDS.includes(p.ageBand));
  const moderate = steps === 0 && sensitive && !noRespirator && aqiMean > SENSITIVE_MASK_AQI;
  const advice = moderate
    ? 'n95-recommended'
    : (MASK_LEVELS[sensitive ? 'sensitive' : 'general'][steps] ?? 'avoid-outing');
  if (advice !== 'n95-recommended' && advice !== 'n95-strongly') return advice;
  if (mode === 'car-closed-ac') return 'none-needed';
  return noRespirator ? 'avoid-outing' : advice;
}

/** What the mask's trace entry is built from: the advice maskFor gave and what it read. */
export interface MaskTraceInput {
  readonly trace: TraceLog;
  /** The entry's id, unique per outing and day. */
  readonly id: string;
  readonly people: readonly Person[];
  readonly aqiMean: number;
  readonly advice: MaskAdvice;
}

/**
 * Records where an outing's mask advice comes from, so "Why this?" cites the CPCB and NCDC
 * statements beside the time and mode; nothing is recorded when no mask is needed. The triggers
 * are official; which level each group gets is this app's stated reading of them (grade D).
 * @example
 * recordMask({ trace, id: 'm-walk-today', people: [dadi], aqiMean: 150, advice: 'n95-recommended' }); // ['m-walk-today']
 */
export function recordMask({ trace, id, people, aqiMean, advice }: MaskTraceInput): string[] {
  if (advice === 'none-needed') return [];
  const index = roundTo(aqiMean, 0);
  const sensitive = people.some(isSensitive);
  return [
    trace.add({
      id,
      rule: `Mask advice for a mean index of ${index} over the outing, ${sensitive ? 'with' : 'with no'} sensitive person on it`,
      inputs: [
        { label: 'Mean index over the outing', value: `${index} (CPCB scale)` },
        { label: 'Sensitive person on it', value: sensitive ? 'yes' : 'no' },
      ],
      formula: `a sensitive person (61+, under 16 or with a condition): an N95 from index ${SENSITIVE_MASK_AQI + 1} (CPCB Moderate); everyone: one level up above each of ${MASK_AQI_STEPS.join(', ')} (NCDC); no respirator fits under 6, so they stay in; a shut car with the AC on recirculation needs none`,
      sourceIds: [...MASK_SOURCE_IDS],
      grade: 'D',
    }),
  ];
}
