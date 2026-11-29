/**
 * One outing: what it is, who goes, when, how long, how far, how it is done, and whether its way
 * of travel can change. Phone first: one column, short fields paired once there is room; the
 * timing window is RoutineTiming's.
 */
import type { ReactElement } from 'react';
import { type Person, ROUTINE_KINDS, type Routine, TRAVEL_MODES } from '@hawa-ghadi/core/schemas';
import { ROUTINE_KIND_LABELS, TRAVEL_MODE_LABELS } from '../../lib/labels';
import { CheckGroup } from './CheckGroup';
import { Field, SelectField } from './Field';
import { entryTitle } from './form-state';
import { NumberField } from './NumberField';
import { RoutineTiming } from './RoutineTiming';

export interface RoutineEntryProps {
  readonly routine: Routine;
  readonly index: number;
  readonly people: readonly Person[];
  readonly onChange: (patch: Partial<Routine>) => void;
  readonly onRemove: () => void;
}

export function RoutineEntry({
  routine,
  index,
  people,
  onChange,
  onRemove,
}: RoutineEntryProps): ReactElement {
  const id = `routines-${index}`;
  const title = entryTitle(routine.label, 'Outing', index);
  const names = Object.fromEntries(people.map((p, i) => [p.id, entryTitle(p.label, 'Person', i)]));
  return (
    <div className="entry">
      <div className="entry__head">
        <h3>{title}</h3>
        <button type="button" className="button button--quiet" onClick={onRemove}>
          Remove <span className="visually-hidden">{title}</span>
        </button>
      </div>
      <div className="field-row">
        <SelectField
          id={`${id}-kind`}
          label="Kind of outing"
          values={ROUTINE_KINDS}
          labels={ROUTINE_KIND_LABELS}
          value={routine.kind}
          onChange={(kind) => onChange({ kind })}
        />
        <Field id={`${id}-label`} label="Name it" hint="Office, evening walk">
          {(control) => (
            <input
              {...control}
              type="text"
              value={routine.label}
              onChange={(e) => onChange({ label: e.target.value })}
            />
          )}
        </Field>
      </div>
      <CheckGroup
        id={`${id}-personIds`}
        legend="Who goes"
        values={people.map((p) => p.id)}
        labels={names}
        selected={routine.personIds}
        onChange={(personIds) => onChange({ personIds })}
      />
      <div className="field-row">
        <Field id={`${id}-start`} label="Usual start">
          {(control) => (
            <input
              {...control}
              type="time"
              value={routine.start}
              onChange={(e) => onChange({ start: e.target.value })}
            />
          )}
        </Field>
        <NumberField
          id={`${id}-durationMin`}
          label="Minutes outside"
          min={1}
          value={routine.durationMin}
          onChange={(durationMin) => onChange({ durationMin })}
        />
      </div>
      <div className="field-row">
        <SelectField
          id={`${id}-mode`}
          label="How it is done"
          values={TRAVEL_MODES}
          labels={TRAVEL_MODE_LABELS}
          value={routine.mode}
          onChange={(mode) => onChange({ mode })}
        />
        <NumberField
          id={`${id}-distanceKm`}
          label="Distance one way (km)"
          hint="0 if it stays in one place"
          min={0}
          step={0.1}
          decimal
          value={routine.distanceKm}
          onChange={(distanceKm) => onChange({ distanceKm })}
        />
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={routine.modeCanChange}
          onChange={(e) => onChange({ modeCanChange: e.target.checked })}
        />
        We could travel another way
      </label>
      <RoutineTiming id={id} routine={routine} onChange={onChange} />
    </div>
  );
}
