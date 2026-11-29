/**
 * Plan facts: the only description of a plan the model ever sees. `planFacts` (plan-facts.ts) writes
 * them; the prompts, the answer guards and the offline explainer read them. Types only, so the engine
 * and the GenAI modules build apart.
 */
import type { PlanDay } from '../schemas/common.js';

/** What the model is shown and what its answer is checked against. */
export interface FactLines {
  readonly day: PlanDay;
  /** One self-contained sentence each, numbers exactly as displayed (for example "PM2.5 62 µg/m³"). */
  readonly lines: readonly string[];
}

/** Sentences of the facts grouped the way a family reads them: the offline explainer's paragraphs. */
export interface FactSections {
  /** The day headline, or the one sentence saying the day is not in the forecast. */
  readonly headline: readonly string[];
  /** The day's actions, most important first. */
  readonly actions: readonly string[];
  /** The day's index sentence. */
  readonly aqi: readonly string[];
  /** The cleanest and worst windows. */
  readonly windows: readonly string[];
  /** Each decision, its outing named "Plan" instead of by id. */
  readonly outings: readonly string[];
  /** The day's airing and purifier actions, then bedroom air, the airing slot and purifier hours. */
  readonly home: readonly string[];
  /** GRAP and the weekly ledger. */
  readonly week: readonly string[];
}

/** The facts for one planned day. */
export interface PlanFacts extends FactLines {
  readonly sections: FactSections;
}
