/**
 * Plan facts: the only description of a plan the model ever sees.
 *
 * Responsibility: the shape both sides of the grounding rule agree on. The engine side
 * (`planFacts`, in plan-facts.ts) writes one plain sentence per fact with its numbers printed the
 * way the screen prints them; the GenAI side (prompts and the faithfulness guard) shows these lines
 * to the model and accepts an answer only when every number in it occurs in some line.
 * Boundary: a type and nothing else, so the engine and GenAI modules can be built apart.
 */
import type { PlanDay } from '../schemas/common.js';

/** The facts for one planned day, in the order the plan matters (day headline first). */
export interface PlanFacts {
  readonly day: PlanDay;
  /** One self-contained sentence each, numbers exactly as displayed (for example "PM2.5 62 µg/m³"). */
  readonly lines: readonly string[];
}
