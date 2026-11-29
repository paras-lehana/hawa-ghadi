/**
 * The "Why this?" log: one entry per decision, with its rule, inputs, formula, sources and grade.
 *
 * Responsibility: collect trace entries while the plan is built and hand back the id each plan
 * item cites, so the UI can show what was decided and how without the engines formatting for
 * display. Text is clipped to the contract's bounds here, once, so no engine can fail validation
 * over a long label. Boundary: a local collector created per plan build; nothing is shared or global.
 */
import { clipText } from '../format.js';
import { MAX_LABEL_CHARS, MAX_LINE_CHARS } from '../schemas/limits.js';
import type { TraceEntry } from '../schemas/plan.js';

/** The contract allows 120 entries; later ones are dropped and their ids simply resolve to nothing. */
const MAX_ENTRIES = 120;
const MAX_INPUTS = 12;
const MAX_SOURCES = 6;

/** Ids of the plan-wide entries that other modules cite by name (the advisory, the indoor plan). */
export const TRACE_IDS = { calibration: 'calibration', grap: 'grap', indoor: 'indoor' } as const;

/** What an engine hands in: a trace entry whose source list may be a shared read-only table row. */
export type TraceInput = Omit<TraceEntry, 'sourceIds'> & { readonly sourceIds: readonly string[] };

export interface TraceLog {
  /** Adds an entry (clipped to the contract) and returns its id. */
  add(entry: TraceInput): string;
  /** The entries so far, in the order added. */
  entries(): TraceEntry[];
}

/**
 * A fresh collector for one plan build.
 * @example
 * const trace = createTrace();
 * trace.add({ id: 'cal', rule: 'Model × 1.6', inputs: [], formula: 'model × r', sourceIds: [], grade: 'D' }); // 'cal'
 */
export function createTrace(): TraceLog {
  const list: TraceEntry[] = [];
  return {
    add(entry) {
      if (list.length < MAX_ENTRIES && !list.some((known) => known.id === entry.id)) {
        list.push({
          id: entry.id,
          rule: clipText(entry.rule, MAX_LINE_CHARS),
          inputs: entry.inputs.slice(0, MAX_INPUTS).map(({ label, value }) => ({
            label: clipText(label, MAX_LABEL_CHARS),
            value: clipText(value, MAX_LINE_CHARS),
          })),
          formula: clipText(entry.formula, MAX_LINE_CHARS),
          sourceIds: entry.sourceIds.slice(0, MAX_SOURCES),
          grade: entry.grade,
        });
      }
      return entry.id;
    },
    entries: () => [...list],
  };
}
