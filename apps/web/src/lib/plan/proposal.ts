/**
 * Applying an Ask proposal to the household.
 *
 * Responsibility: turn "move the walk to 3 pm" into a changed household, only when the family
 * presses Apply: one routine's start time or travel mode, re-validated with core's
 * `householdSchema` so the proposal can never produce a household the engines would reject (an
 * outing running past midnight, a mode the schema does not know). Boundary: pure; saving the new
 * household and re-planning are the page's job.
 */
import { appError, err, ok, type AppError, type Result } from '@hawa-ghadi/core';
import { type AskResponse, type Household, householdSchema } from '@hawa-ghadi/core/schemas';

/** What a proposal changes about one outing. */
export type Proposal = NonNullable<AskResponse['proposal']>;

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
