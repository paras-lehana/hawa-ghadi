/**
 * The sources register: every publication a number in the plan comes from, with who published it,
 * when, and its evidence grade as a chip that says the grade in words. Each entry carries the id
 * that "Why this?" and the home page's facts link to.
 */
import type { ReactElement } from 'react';
import { SOURCES } from '@hawa-ghadi/core/domain';
import { GRADE_LABELS } from '../../lib/labels';
import { sourceAnchorId } from '../ui/element-ids';

export function SourcesRegister(): ReactElement {
  return (
    <ol className="sources">
      {SOURCES.map((source) => (
        <li key={source.id} id={sourceAnchorId(source.id)}>
          <a href={source.url}>{source.title}</a>
          <span className="sources__meta">
            {source.publisher}, {source.year}
          </span>
          <span className={`grade grade--${source.grade.toLowerCase()}`}>
            Grade {GRADE_LABELS[source.grade]}
          </span>
        </li>
      ))}
    </ol>
  );
}
