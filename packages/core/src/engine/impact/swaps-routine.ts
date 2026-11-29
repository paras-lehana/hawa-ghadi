/**
 * Routine swaps priced per week: "go by metro instead", "take the bus", "walk".
 *
 * Responsibility: for each outing whose way of travelling the family can change, price every other
 * feasible mode (at its best start, constraints ignored) against how the outing is done now: the
 * inhaled PM2.5 and street PM2.5 and CO2 saved per week (the mean of the planned days times the
 * days a week the outing happens), the fare change, the time change, and the trade-off in words
 * whenever one of the ledgers gets worse (cycling breathes harder; a shut car emits more). Boundary:
 * pure; the swaps of one outing share a group id, so "what if" ticks at most one and the weekly
 * ledger counts the outing once.
 */
import { MODE_EMISSION, TRIP_SOURCE_IDS } from '../../domain/emissions/modes.js';
import { ROUTINE_KIND_DEFAULTS } from '../../domain/exposure/routine-kinds.js';
import { clipText, formatInr, roundTo } from '../../format.js';
import { roundRange, savingRange, scaleRange, sumRanges } from '../../range.js';
import { clockOf } from '../../schemas/common.js';
import type { Range } from '../../schemas/common.js';
import type { Routine, TravelMode } from '../../schemas/household.js';
import { MAX_LABEL_CHARS, MAX_LINE_CHARS } from '../../schemas/limits.js';
import type { Swap } from '../../schemas/plan.js';
import type { Candidate } from '../routine-candidates.js';
import type { RoutineDayResult } from '../routine.js';
import type { TraceInput, TraceLog } from '../trace.js';
import { betterLedgers, compareSwaps } from './rank.js';

/** Up to this many mode swaps are offered per outing, best first (the rest are the same idea with less to gain). */
const SWAPS_PER_ROUTINE = 2;
/** Extra minutes per trip that still feel like the same errand, and the most before it is a different day (our judgement, grade D). */
const EASY_EXTRA_MIN = 5;
const MEDIUM_EXTRA_MIN = 15;

/**
 * The group id the ledger and the "what if" use for how one outing is made.
 * @example
 * routineGroup('r2'); // 'routine:r2'
 */
export function routineGroup(routineId: string): string {
  return `routine:${routineId}`;
}

export interface RoutineSwapInput {
  readonly routine: Routine;
  /** One result per planned day. */
  readonly results: readonly RoutineDayResult[];
}

interface Pair {
  readonly current: Candidate;
  readonly option: Candidate;
}

/** A swap with the trace entry it will log if it makes the cut (only the swaps shown are logged). */
interface Draft {
  readonly swap: Swap;
  readonly entry: TraceInput;
}

/** The weekly saving of one quantity: the mean over the planned days of (now − with the swap) times outings a week. */
function weekly(
  pairs: readonly Pair[],
  daysPerWeek: number,
  pick: (candidate: Candidate) => Range,
  decimals: number,
): Range {
  const perDay = sumRanges(
    pairs.map(({ current, option }) => savingRange(pick(current), pick(option))),
  );
  return roundRange(scaleRange(perDay, daysPerWeek / pairs.length), decimals);
}

/** What gets worse, in words: a swap is never sold on one ledger while hiding another. */
function tradeOffs(mode: TravelMode, breathe: Range, pm25: Range, co2: Range): string {
  const worse = [
    breathe.mid < 0 ? `${-breathe.mid} µg more inhaled` : '',
    pm25.mid < 0 ? `${-pm25.mid} g more street PM2.5` : '',
    co2.mid < 0 ? `${-co2.mid} kg more CO2` : '',
  ].filter((part) => part !== '');
  const note = MODE_EMISSION[mode].note;
  return [worse.length === 0 ? '' : `Trade-off per week: ${worse.join(', ')}.`, note]
    .filter((part) => part !== '')
    .join(' ');
}

function effortFor(extraMinutes: number): Swap['effort'] {
  if (extraMinutes <= EASY_EXTRA_MIN) return 'easy';
  return extraMinutes <= MEDIUM_EXTRA_MIN ? 'medium' : 'hard';
}

/** The swaps for one outing: other modes that better at least one ledger, best two. */
function swapsFor({ routine, results }: RoutineSwapInput, trace: TraceLog): Swap[] {
  const daysPerWeek = ROUTINE_KIND_DEFAULTS[routine.kind].daysPerWeek;
  const modes = new Set(
    results.flatMap((result) => result.byMode.map((candidate) => candidate.mode)),
  );
  modes.delete(routine.mode);
  const drafts = [...modes].flatMap((mode): Draft[] => {
    const pairs = results.flatMap((result): Pair[] => {
      const option = result.byMode.find((candidate) => candidate.mode === mode);
      return option === undefined ? [] : [{ current: result.current, option }];
    });
    const first = pairs[0];
    if (first === undefined) return [];
    const breathe = weekly(pairs, daysPerWeek, (c) => c.dose, 0);
    const pm25 = weekly(pairs, daysPerWeek, (c) => c.emission.pm25G, 2);
    const co2 = weekly(pairs, daysPerWeek, (c) => c.emission.co2Kg, 2);
    if (betterLedgers([breathe, pm25, co2]) === 0) return [];
    const { current, option } = first;
    const label = MODE_EMISSION[mode].label;
    const cost =
      current.costInr === null || option.costInr === null
        ? null
        : roundTo((option.costInr - current.costInr) * daysPerWeek, 0);
    const minutes = option.extraMinutes;
    const timing =
      minutes === 0
        ? 'the same time'
        : `about ${Math.abs(minutes)} min ${minutes > 0 ? 'longer' : 'shorter'}`;
    const fare =
      cost === null || cost === 0
        ? ''
        : `, ${formatInr(Math.abs(cost))} a week ${cost > 0 ? 'more' : 'less'}`;
    const detail = `Go ${label} instead of ${MODE_EMISSION[routine.mode].label}, starting ${clockOf(option.startMin)}: ${timing} per trip${fare}. ${tradeOffs(mode, breathe, pm25, co2)}`;
    const entry: TraceInput = {
      id: `swap-${routine.id}-${mode}`,
      rule: `${routine.label}: go ${label}: about ${breathe.mid} µg less inhaled, ${pm25.mid} g less street PM2.5 and ${co2.mid} kg less CO2 per week (negative means more).`,
      inputs: [
        { label: 'Outing', value: routine.label },
        { label: 'Now and swap', value: `${MODE_EMISSION[routine.mode].label} and ${label}` },
        { label: 'Outings a week', value: String(daysPerWeek) },
        { label: 'Planned days averaged', value: String(pairs.length) },
      ],
      formula:
        'weekly saving = mean over planned days of (outing now − outing with the swap) × outings a week',
      sourceIds: TRIP_SOURCE_IDS,
      grade: 'B',
    };
    const swap: Swap = {
      id: `${routine.id}-${mode}`,
      group: routineGroup(routine.id),
      title: clipText(`${routine.label}: go ${label}`, MAX_LABEL_CHARS),
      detail: clipText(detail, MAX_LINE_CHARS),
      breatheLessUgPerWeek: breathe,
      emitLessPm25GPerWeek: pm25,
      emitLessCo2KgPerWeek: co2,
      costInrPerWeek: cost,
      effort: effortFor(minutes),
      traceIds: [entry.id],
    };
    return [{ swap, entry }];
  });
  return drafts
    .sort((a, b) => compareSwaps(a.swap, b.swap))
    .slice(0, SWAPS_PER_ROUTINE)
    .map(({ swap, entry }) => {
      trace.add(entry);
      return swap;
    });
}

/**
 * The mode swaps for every outing the family can change.
 * @example
 * routineSwaps([{ routine, results }], trace).map((swap) => swap.title); // ['Papa to office: go by metro']
 */
export function routineSwaps(inputs: readonly RoutineSwapInput[], trace: TraceLog): Swap[] {
  return inputs.flatMap((input) => swapsFor(input, trace));
}
