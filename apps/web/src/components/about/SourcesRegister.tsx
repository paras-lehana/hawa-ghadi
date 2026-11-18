/**
 * The sources register: every publication a number in Hawa Ghadi comes from, with its grade.
 *
 * Responsibility: render core's `SOURCES` (title, publisher, year, link, evidence grade), so any
 * "Why this?" source id can be looked up here. Boundary: data from core only; nothing typed here.
 */
import type { ReactElement } from 'react';
import { SOURCES } from '@hawa-ghadi/core/domain';
import { GRADE_LABELS } from '../../lib/labels';

export function SourcesRegister(): ReactElement {
  return (
    <ol className="sources">
      {SOURCES.map((source) => (
        <li key={source.id} id={`source-${source.id}`}>
          <a href={source.url}>{source.title}</a>
          <span className="muted">
            {' '}
            · {source.publisher}, {source.year} · grade {GRADE_LABELS[source.grade]}
          </span>
        </li>
      ))}
    </ol>
  );
}
