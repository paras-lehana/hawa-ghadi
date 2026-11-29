/**
 * The sources register: every publication a number in the plan comes from, with its evidence
 * grade. Each entry carries the id that "Why this?" links to.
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
          <span className="muted">
            {' '}
            · {source.publisher}, {source.year} · grade {GRADE_LABELS[source.grade]}
          </span>
        </li>
      ))}
    </ol>
  );
}
