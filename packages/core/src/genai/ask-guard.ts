/**
 * Ask guard: a model's reply is used only if it is grounded in the plan and changes nothing by itself.
 *
 * Responsibility: accept a reply when every number in it occurs in the plan facts, and a proposal
 * only when it names a routine of this household (by id or label) and changes its start or mode to
 * a valid, different value (a start or mode that only restates the outing's own is dropped first,
 * not held against the reply). The proposed start is the one number code validates itself, so it may
 * be written even when the facts do not print it. The facts name outings by id for the model; an
 * id it echoes is shown to the family as the outing's name. Boundary: pure; undefined sends the
 * server to the offline twin, and an accepted proposal still waits for the user's Apply.
 */
import type { FactLines } from '../engine/facts.js';
import { canChangeMode } from '../engine/routine-options.js';
import type { AskReply } from '../schemas/api.js';
import { MINUTES_PER_DAY, hhmmSchema, minutesOfDay } from '../schemas/common.js';
import type { Household, Routine } from '../schemas/household.js';
import { figuresGrounded } from './faithfulness.js';
import { quoteKey } from './readers.js';

type Proposal = NonNullable<AskReply['proposal']>;

/** "(outing r1)" or "outing r1": how the facts name an outing for the model, which a model may echo. */
const OUTING_ID_MENTION = /\s*\(\s*outing\s+([^\s()]+)\s*\)|\bouting\s+([^\s(),.;:!?]+)/giu;

/**
 * The text with each mention of one of this household's outing ids replaced by the outing's name
 * (a bracketed mention is dropped, since the name is beside it); any other words stay as written.
 * @example
 * withoutOutingIds('Moving Dadi walk (outing r1) to 15:00 is suggested.', household); // 'Moving Dadi walk to 15:00 is suggested.'
 */
function withoutOutingIds(text: string, household: Household): string {
  return text.replace(
    OUTING_ID_MENTION,
    (mention: string, bracketed: string | undefined, bare: string | undefined): string => {
      const routine = household.routines.find((entry) => entry.id === (bracketed ?? bare));
      if (routine === undefined) return mention;
      return bracketed === undefined ? routine.label : '';
    },
  );
}

/** A start the engine can plan: a real clock time, and the outing still ends before midnight. */
function validStart(start: string, routine: Routine): boolean {
  return (
    hhmmSchema.safeParse(start).success &&
    minutesOfDay(start) + routine.durationMin <= MINUTES_PER_DAY
  );
}

/**
 * The proposal without a start or mode that repeats what the outing already does: "move the walk
 * to 15:00, on foot" changes only the start, so the restated mode must not sink the whole reply.
 * @example
 * withoutUnchanged({ summary: 'Move it', routineId: 'r3', start: '15:00', mode: 'on-foot' }, walk); // no mode
 */
function withoutUnchanged(proposal: Proposal, routine: Routine): Proposal {
  const { start, mode, ...rest } = proposal;
  return {
    ...rest,
    ...(start === undefined || start === routine.start ? {} : { start }),
    ...(mode === undefined || mode === routine.mode ? {} : { mode }),
  };
}

/**
 * The proposed start as a family says it ("3" of "3 pm" for 15:00, "3:30" for 15:30): code checked
 * the start, so an answer that echoes the hour the family asked for is not refused for it.
 * @example
 * spokenStart('15:30'); // '3:30'
 */
function spokenStart(start: string): string {
  const [hours = 0, minutes = 0] = start.split(':').map(Number);
  const hour = ((hours + 11) % 12) + 1;
  return minutes === 0 ? String(hour) : `${hour}:${String(minutes).padStart(2, '0')}`;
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
function settledKind(reply: AskReply): AskReply['kind'] | undefined {
  if (reply.kind === 'refusal') return reply.proposal === undefined ? 'refusal' : undefined;
  return reply.proposal === undefined ? 'answer' : 'proposal';
}

/**
 * The reply when it is grounded and its proposal is valid; undefined otherwise.
 * @example
 * guardAskAnswer({ kind: 'answer', answer: 'The cleanest window is 14:00 to 16:00.' }, { day: 'today', lines: ['Cleanest window on today: 14:00 to 16:00.'] }, household); // the same reply
 */
export function guardAskAnswer(
  reply: AskReply,
  facts: FactLines,
  household: Household,
): AskReply | undefined {
  const kind = settledKind(reply);
  if (kind === undefined) return undefined;
  const answer = withoutOutingIds(reply.answer, household);
  if (reply.proposal === undefined) {
    return figuresGrounded([reply.answer], facts.lines) ? { ...reply, kind, answer } : undefined;
  }
  const named = reply.proposal.routineId;
  const routine =
    household.routines.find((entry) => entry.id === named) ??
    household.routines.find((entry) => quoteKey(entry.label) === quoteKey(named));
  if (routine === undefined) return undefined;
  const proposal = withoutUnchanged(reply.proposal, routine);
  if (!validChange(proposal, routine)) return undefined;
  const { start } = proposal;
  const lines = start === undefined ? facts.lines : [...facts.lines, start, spokenStart(start)];
  const summary = withoutOutingIds(proposal.summary, household);
  return figuresGrounded([reply.answer, proposal.summary], lines)
    ? { ...reply, kind, answer, proposal: { ...proposal, routineId: routine.id, summary } }
    : undefined;
}
