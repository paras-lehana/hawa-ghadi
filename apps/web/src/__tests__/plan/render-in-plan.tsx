/** Renders a plan component the way the plan page does: routed, inside `PlanContext`. */
import type { ReactElement } from 'react';
import type { RenderResult } from '@testing-library/react';
import type { Household } from '@hawa-ghadi/core/schemas';
import { PlanContext } from '../../components/plan/plan-context';
import { renderAt } from '../helpers';
import { TODAY, sampleHousehold } from './plan-fixture';

/**
 * Renders `ui` for a household (the Dwarka sample unless given) on the pinned day.
 * @example
 * renderInPlan(<AskTab onApply={() => undefined} />);
 */
export function renderInPlan(
  ui: ReactElement,
  household: Household = sampleHousehold(),
): RenderResult {
  const value = { household, today: TODAY, version: 1, save: () => undefined };
  return renderAt(<PlanContext value={value}>{ui}</PlanContext>);
}
