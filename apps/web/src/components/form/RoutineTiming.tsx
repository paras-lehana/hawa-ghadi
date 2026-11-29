/**
 * Whether an outing's time can move, and if so the earliest and latest start the plan may use.
 * Ticking "can move" opens a window around the usual start for the family to adjust.
 */
import type { ReactElement } from 'react';
import type { Routine } from '@hawa-ghadi/core/schemas';
import { Field } from './Field';
import { flexibleAround } from './form-draft';

export interface RoutineTimingProps {
  /** The outing's id prefix, e.g. `routines-0`. */
  readonly id: string;
  readonly routine: Routine;
  readonly onChange: (patch: Partial<Routine>) => void;
}

export function RoutineTiming({ id, routine, onChange }: RoutineTimingProps): ReactElement {
  const flexible = routine.timing.kind === 'flexible' ? routine.timing : undefined;
  function setMovable(movable: boolean): void {
    onChange({ timing: movable ? flexibleAround(routine.start) : { kind: 'fixed' } });
  }
  return (
    <>
      <label className="check">
        <input
          type="checkbox"
          checked={flexible !== undefined}
          onChange={(e) => setMovable(e.target.checked)}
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
