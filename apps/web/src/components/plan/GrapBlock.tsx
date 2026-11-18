/**
 * The implied GRAP stage for Delhi NCR places, with what that stage restricts.
 *
 * Responsibility: show the Graded Response Action Plan stage the forecast's worst 24-hour AQI
 * implies, its restrictions as the engine lists them, and core's statement that the Commission for
 * Air Quality Management announces the actual stage. Boundary: only the engine's `Grap` and core's
 * stage names are drawn; outside Delhi NCR the block says so (the community advisory) or stays out
 * of the way.
 */
import type { ReactElement } from 'react';
import { GRAP_NOTE, GRAP_STAGES } from '@hawa-ghadi/core/domain';
import type { Grap } from '@hawa-ghadi/core/schemas';

export interface GrapBlockProps {
  readonly grap: Grap;
  /** Say that GRAP does not apply (the community notice) instead of showing nothing. */
  readonly explainNotApplicable?: boolean;
}

/** The heading for a stage: core's own name for it, or the plain statement that none is implied. */
function stageHeading(stage: Grap['impliedStage']): string {
  return stage === 0
    ? 'Delhi NCR: the forecast does not imply a GRAP stage'
    : `Delhi NCR: the forecast implies GRAP ${GRAP_STAGES[stage].name}`;
}

export function GrapBlock({
  grap,
  explainNotApplicable = false,
}: GrapBlockProps): ReactElement | null {
  if (!grap.applies) {
    return explainNotApplicable ? (
      <p className="muted">
        GRAP, Delhi NCR’s Graded Response Action Plan, applies only to places in the NCR.
      </p>
    ) : null;
  }
  return (
    <div className="grap notice">
      <h3>{stageHeading(grap.impliedStage)}</h3>
      <p>
        Based on a worst 24-hour AQI estimate of {grap.basisAqi}. {GRAP_NOTE}
      </p>
      {grap.restrictions.length === 0 ? null : (
        <ul>
          {grap.restrictions.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
