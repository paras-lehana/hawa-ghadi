/**
 * The sources register: every publication a number in Hawa Ghadi comes from.
 *
 * Responsibility: one list of sources with their evidence grades, so a "Why this?" trace id, the
 * About page and the tests all resolve the same ids. Grades: A official or peer-reviewed, B
 * institutional, C secondary, D our own assumption (the row says why). Boundary: joins the three
 * parts (air, exposure, emissions) and owns the id lookup; accessed 2026-11-19, the figures
 * themselves live in the neighbouring tables.
 */
import { SOURCES_AIR } from './sources-air.js';
import { SOURCES_EMISSIONS } from './sources-emissions.js';
import { SOURCES_EXPOSURE } from './sources-exposure.js';
import type { Source } from './source-types.js';

export type { Source } from './source-types.js';

export const SOURCES: readonly Source[] = [
  ...SOURCES_AIR,
  ...SOURCES_EXPOSURE,
  ...SOURCES_EMISSIONS,
];

/** Lookup by id for the About page and the tests. */
export const SOURCE_IDS: ReadonlySet<string> = new Set(SOURCES.map((source) => source.id));
