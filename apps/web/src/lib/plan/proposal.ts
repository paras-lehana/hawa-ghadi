/**
 * Applying an Ask proposal ("move the walk to 3 pm") to the household.
 *
 * Responsibility: change one routine's start time or travel mode, then re-validate with core's
 * `householdSchema`, so a proposal can never produce a household the engines would reject (an
 * outing past midnight, an unknown mode). Boundary: pure; saving and re-planning are the page's.
 */
import { appError, err, ok, type AppError, type Result } from '@hawa-ghadi/core';
import { type AskResponse, type Household, householdSchema } from '@hawa-ghadi/core/schemas';

/** What a proposal changes about one outing. */
export type Proposal = NonNullable<AskResponse['proposal']>;

/** What the family chose for a proposal. */
export type ProposalDecision = 'applied' | 'dismissed';

/** Applies a proposal the family approved; returns a message only when it could not be applied. */
export type ApplyProposal = (proposal: Proposal) => string | undefined;

export const PROPOSAL_STALE_MESSAGE =
  'That outing is no longer in your plan, so the change was not applied.';
export const PROPOSAL_INVALID_MESSAGE =
  'That change does not fit your day (for example, it would run past midnight), so it was not applied.';

/**
 * The household with the proposal applied.
 * @example
 * applyProposal(household, { summary: 'Walk at 15:00', routineId: 'r1', start: '15:00' });
 */
export function applyProposal(
  household: Household,
  proposal: Proposal,
): Result<Household, AppError> {
  if (!household.routines.some((routine) => routine.id === proposal.routineId)) {
    return err(appError('VALIDATION_FAILED', PROPOSAL_STALE_MESSAGE));
  }
  const changed = {
    ...household,
    routines: household.routines.map((routine) =>
      routine.id === proposal.routineId
        ? {
            ...routine,
            start: proposal.start ?? routine.start,
            mode: proposal.mode ?? routine.mode,
          }
        : routine,
    ),
  };
  const checked = householdSchema.safeParse(changed);
  return checked.success
    ? ok(checked.data)
    : err(appError('VALIDATION_FAILED', PROPOSAL_INVALID_MESSAGE));
}
