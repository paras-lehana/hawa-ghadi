/**
 * The shape of a source and the one-line table row builder.
 *
 * Responsibility: the `Source` type every register file shares and `row`, which builds a source
 * from a tuple so each table entry stays one source. Boundary: types and a builder; the rows
 * live in the `sources-*.ts` files and `sources.ts` joins them.
 */
import type { Grade } from '../schemas/common.js';

export interface Source {
  readonly id: string;
  readonly title: string;
  readonly publisher: string;
  readonly year: number;
  readonly url: string;
  readonly grade: Grade;
}

/** One source as a table row: id, grade, publisher, year, title, url. */
export const row = (
  ...fields: readonly [
    id: string,
    grade: Grade,
    publisher: string,
    year: number,
    title: string,
    url: string,
  ]
): Source => {
  const [id, grade, publisher, year, title, url] = fields;
  return { id, grade, publisher, year, title, url };
};
