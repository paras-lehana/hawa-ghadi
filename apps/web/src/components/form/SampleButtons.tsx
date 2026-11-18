/**
 * "Try a sample": four households from core that fill the form so a visitor can see a plan at once.
 *
 * Responsibility: one button per core sample; pressing it fills every field (the place included)
 * and says so, but never makes the plan — the family still presses "Make our plan". Boundary:
 * the samples are core's data (`SAMPLES`); this only offers them.
 */
import type { ReactElement } from 'react';
import { SAMPLES } from '@hawa-ghadi/core/domain';
import type { Household } from '@hawa-ghadi/core/schemas';

export interface SampleButtonsProps {
  readonly onFill: (household: Household, title: string) => void;
}

export function SampleButtons({ onFill }: SampleButtonsProps): ReactElement {
  return (
    <div className="samples" role="group" aria-labelledby="samples-label">
      <p id="samples-label" className="field__label">
        Or try a sample family
      </p>
      <div className="chips">
        {SAMPLES.map((sample) => (
          <button
            key={sample.id}
            type="button"
            className="button"
            onClick={() => onFill(sample.household, sample.title)}
          >
            {sample.title}
          </button>
        ))}
      </div>
    </div>
  );
}
