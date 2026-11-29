/**
 * The calibration chip: whether the forecast has been set to a reading the family trusts.
 *
 * Responsibility: show "Model × 3.1" with the engine's own explanation when a reading was applied
 * (the label says it is an estimate, and when the hours fade back toward the model), or invite the
 * family to add a reading when none was. Boundary: text from the engine's `calibration`; adding a
 * reading happens on the family form.
 */
import type { HouseholdPlan } from '@hawa-ghadi/core/schemas';
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { ELEMENT_IDS } from '../../ui/element-ids';

export interface CalibrationChipProps {
  readonly calibration: HouseholdPlan['calibration'];
}

/** One decimal is as precise as a clamped 0.5–4.0 ratio deserves. */
const FACTOR_DIGITS = 1;

export function CalibrationChip({ calibration }: CalibrationChipProps): ReactElement {
  if (!calibration.applied) {
    return (
      <p className="chip chip--plain">
        <strong>Forecast model level.</strong> {calibration.note}{' '}
        <Link to={`/#${ELEMENT_IDS.readingHeading}`}>Add a reading you trust</Link> to set the
        level.
      </p>
    );
  }
  return (
    <p className="chip chip--applied">
      <strong>Model × {calibration.factor.toFixed(FACTOR_DIGITS)}</strong>
      <span>{calibration.note}</span>
    </p>
  );
}
