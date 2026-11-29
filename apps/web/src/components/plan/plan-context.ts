/**
 * What every part of the plan screen shares: the household being planned, the plan's day, the
 * household's version and how to save a change. `PlanView` provides it once, and the cards,
 * panels and tabs that need a value read it here instead of receiving it through every layer.
 */
import { createContext, useContext } from 'react';
import type { Household } from '@hawa-ghadi/core/schemas';

export interface PlanContextValue {
  readonly household: Household;
  /** The browser's date when the plan was built (YYYY-MM-DD), so links land on the right day. */
  readonly today: string;
  /** Bumps on every change to the household, so an answer about an older one is dropped. */
  readonly version: number;
  readonly save: (household: Household) => void;
}

export const PlanContext = createContext<PlanContextValue | undefined>(undefined);

/**
 * The plan screen's shared values; only available inside `PlanContext`.
 * @example
 * const { household, today } = usePlanContext();
 */
export function usePlanContext(): PlanContextValue {
  const value = useContext(PlanContext);
  if (value === undefined) throw new Error('usePlanContext needs a PlanContext provider.');
  return value;
}
