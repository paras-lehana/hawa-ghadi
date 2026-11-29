/**
 * Ask guard: a model's reply is used only if it is grounded in the plan and changes nothing by itself.
 *
 * Responsibility: accept a reply when every number in it occurs in the plan facts, and when a
 * proposal names a routine of this household (by id, or by its label, which is mapped to the id)
 * and changes only that routine's start or travel mode to a valid, different value (a mode only
 * where the planner could change it too). The reply's kind is read from its content. The proposed
 * start is the one number code has validated itself, so it may be written even when the facts do
 * not print it. Boundary: pure; a rejected reply (undefined) sends the server to the offline twin,
 * and an accepted proposal still waits for the user's Apply.
 */
import type { PlanFacts } from '../engine/facts.js';
import { canChangeMode } from '../engine/routine-options.js';
import type { AskResponse } from '../schemas/api.js';
import { MINUTES_PER_DAY, hhmmSchema, minutesOfDay } from '../schemas/common.js';
import type { Household, Routine } from '../schemas/household.js';
import { figuresGrounded } from './faithfulness.js';
import { quoteKey } from './readers.js';

type Reply = Omit<AskResponse, 'provenance'>;
type Proposal = NonNullable<Reply['proposal']>;

/** A start the engine can plan: a real clock time, and the outing still ends before midnight. */
function validStart(start: string, routine: Routine): boolean {
  return (
    hhmmSchema.safeParse(start).success &&
    minutesOfDay(start) + routine.durationMin <= MINUTES_PER_DAY
  );
}

/** A change the family could apply: something differs, and a mode change is possible for this outing. */
function validChange(proposal: Proposal, routine: Routine): boolean {
  const startOk =
    proposal.start === undefined ||
    (validStart(proposal.start, routine) && proposal.start !== routine.start);
  const modeOk =
    proposal.mode === undefined || (canChangeMode(routine) && proposal.mode !== routine.mode);
  return (proposal.start !== undefined || proposal.mode !== undefined) && startOk && modeOk;
}

/**
 * The reply's kind read from its content: a proposal object makes it a proposal and its absence an
 * answer, whatever label the model chose; a refusal must not carry a proposal (undefined).
 * @example
 * settledKind({ kind: 'answer', answer: 'Move it.', proposal }); // 'proposal'
 */
function settledKind(reply: Reply): Reply['kind'] | undefined {
  if (reply.kind === 'refusal') return reply.proposal === undefined ? 'refusal' : undefined;
  return reply.proposal === undefined ? 'answer' : 'proposal';
}

/**
 * The reply when it is grounded and its proposal is valid; undefined otherwise.
 * @example
 * guardAskAnswer({ kind: 'answer', answer: 'The cleanest window is 14:00 to 16:00.' }, { day: 'today', lines: ['Cleanest window on today: 14:00 to 16:00.'] }, household); // the same reply
 */
export function guardAskAnswer(
  reply: Reply,
  facts: PlanFacts,
  household: Household,
): Reply | undefined {
  const kind = settledKind(reply);
  if (kind === undefined) return undefined;
  const { proposal } = reply;
  if (proposal === undefined) {
    return figuresGrounded([reply.answer], facts.lines) ? { ...reply, kind } : undefined;
  }
  const routine =
    household.routines.find((entry) => entry.id === proposal.routineId) ??
    household.routines.find((entry) => quoteKey(entry.label) === quoteKey(proposal.routineId));
  if (routine === undefined || !validChange(proposal, routine)) return undefined;
  const lines = proposal.start === undefined ? facts.lines : [...facts.lines, proposal.start];
  return figuresGrounded([reply.answer, proposal.summary], lines)
    ? { ...reply, kind, proposal: { ...proposal, routineId: routine.id } }
    : undefined;
}
