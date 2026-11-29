/**
 * One entry of "Why this?": the rule, its inputs, the formula, the sources and the evidence grade.
 *
 * Responsibility: make a decision checkable. Each source links to its line in the About page's
 * register (where the publisher, year and original link are), and the grade says how firm the
 * evidence is (A official or peer-reviewed down to D a stated assumption). Boundary: draws a
 * `TraceEntry` from the plan; nothing is looked up except the source titles.
 */
import { SOURCES } from '@hawa-ghadi/core/domain';
import type { TraceEntry } from '@hawa-ghadi/core/schemas';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { GRADE_LABELS } from '../../../lib/labels';
import { sourceAnchorId } from '../../ui/element-ids';

export interface TraceBlockProps {
  readonly entry: TraceEntry;
}

/** A source's title for an id, or the id itself for one the register does not know. */
function sourceTitle(id: string): string {
  return SOURCES.find((source) => source.id === id)?.title ?? id;
}

export function TraceBlock({ entry }: TraceBlockProps): ReactElement {
  return (
    <div className="trace">
      <p className="trace__rule">
        <strong>{entry.rule}</strong>
      </p>
      <dl className="trace__facts">
        {entry.inputs.length === 0 ? null : (
          <>
            <dt>Inputs</dt>
            <dd>
              <ul>
                {entry.inputs.map((input) => (
                  <li key={input.label}>
                    {input.label}: {input.value}
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        <dt>Formula</dt>
        <dd>
          <code>{entry.formula}</code>
        </dd>
        {entry.sourceIds.length === 0 ? null : (
          <>
            <dt>Sources</dt>
            <dd>
              <ul>
                {entry.sourceIds.map((id) => (
                  <li key={id}>
                    <Link to={`/about#${sourceAnchorId(id)}`}>{sourceTitle(id)}</Link>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        <dt>Evidence grade</dt>
        <dd>{GRADE_LABELS[entry.grade]}</dd>
      </dl>
    </div>
  );
}
