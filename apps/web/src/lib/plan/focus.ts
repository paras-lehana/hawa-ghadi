/**
 * Moving focus to the plan's title.
 *
 * Responsibility: one id and one function for "the plan just appeared or changed", so a screen
 * reader announces the result and keyboard users continue from it. Boundary: DOM focus only; the
 * title itself is rendered by `PageHero` with this id.
 */

/** The id the plan page gives its h1. */
export const PLAN_HEADING_ID = 'plan-heading';

/**
 * Focuses the plan's title without scrolling the page away from where the reader is.
 * @example
 * focusPlanHeading();
 */
export function focusPlanHeading(): void {
  document.getElementById(PLAN_HEADING_ID)?.focus({ preventScroll: true });
}
