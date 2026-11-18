/**
 * Whether an outing's time can move, and if so the earliest and latest start the plan may use.
 *
 * Responsibility: switch core's `Timing` between fixed and flexible; ticking "can move" opens a
 * window of FLEX_WINDOW_MIN either side of the usual start for the family to adjust. Boundary:
 * controlled; the outing owns the value.
 */
import type { ReactElement } from 'react';
import type { Routine } from '@hawa-ghadi/core/schemas';
import { Field } from './Field';
import { FLEX_WINDOW_MIN, shiftTime } from './form-draft';

export interface RoutineTimingProps {
  /** The outing's id prefix, e.g. `routines-0`. */
  readonly id: string;
  readonly routine: Routine;
  readonly onChange: (patch: Partial<Routine>) => void;
}

export function RoutineTiming({ id, routine, onChange }: RoutineTimingProps): ReactElement {
  const flexible = routine.timing.kind === 'flexible' ? routine.timing : undefined;
  const opened = {
    kind: 'flexible',
    earliest: shiftTime(routine.start, -FLEX_WINDOW_MIN),
    latest: shiftTime(routine.start, FLEX_WINDOW_MIN),
  } as const;
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={flexible !== undefined}
          onChange={(e) => onChange({ timing: e.target.checked ? opened : { kind: 'fixed' } })}
        />
        The time can move
      </label>
      {flexible === undefined ? null : (
        <div className="field-row">
          <Field id={`${id}-timing-earliest`} label="Earliest start">
            {(control) => (
              <input
                {...control}
                type="time"
                value={flexible.earliest}
                onChange={(e) => onChange({ timing: { ...flexible, earliest: e.target.value } })}
              />
            )}
          </Field>
          <Field id={`${id}-timing-latest`} label="Latest start">
            {(control) => (
              <input
                {...control}
                type="time"
                value={flexible.latest}
                onChange={(e) => onChange({ timing: { ...flexible, latest: e.target.value } })}
              />
            )}
          </Field>
        </div>
      )}
    </>
  );
}
