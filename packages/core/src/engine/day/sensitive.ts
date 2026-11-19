/**
 * Safety notes for the sensitive people in a household.
 *
 * Responsibility: pick, from the shared notes table, the notes for the groups present (an age band
 * of infants, children or elders, and each condition) once the worst category of the planned days
 * reaches the note's own threshold. Boundary: pure; the words live in the domain copy, which keeps
 * them to MoHFW and NCDC advice (never a diagnosis or a dose).
 */
import { BAND_GROUP, SENSITIVE_NOTES } from '../../domain/copy.js';
import type { Person } from '../../schemas/household.js';
import { AQI_CATEGORIES, type AqiCategory } from '../../schemas/plan.js';

/**
 * One note per sensitive group present, in the table's order, for a worst category.
 * @example
 * sensitiveNotes([{ id: 'p1', label: 'Dadi', ageBand: '61-plus', conditions: ['asthma'] }], 'poor').length; // 2 (elder, asthma)
 */
export function sensitiveNotes(people: readonly Person[], worst: AqiCategory): string[] {
  const present = new Set<string>();
  for (const person of people) {
    const band = BAND_GROUP[person.ageBand];
    if (band !== null) present.add(band);
    for (const condition of person.conditions) present.add(condition);
  }
  const reached = (from: AqiCategory): boolean =>
    AQI_CATEGORIES.indexOf(worst) >= AQI_CATEGORIES.indexOf(from);
  return Object.entries(SENSITIVE_NOTES)
    .filter(([group, note]) => present.has(group) && reached(note.from))
    .map(([, note]) => note.text);
}
