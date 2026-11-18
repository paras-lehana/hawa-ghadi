/**
 * One outing: what it is, who goes, when, how long, how far, how it is done, and whether its time
 * or its way of travel can change.
 *
 * Responsibility: every field of core's `Routine`, phone first (one column, short fields paired
 * once there is room); the timing window is RoutineTiming's. Boundary: controlled; the section
 * owns the list.
 */
import type { ReactElement } from 'react';
import { type Person, ROUTINE_KINDS, type Routine, TRAVEL_MODES } from '@hawa-ghadi/core/schemas';
import { ROUTINE_KIND_LABELS, TRAVEL_MODE_LABELS } from '../../lib/labels';
import { CheckGroup } from './CheckGroup';
import { Field, numberText, optionsFor, pick } from './Field';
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
  const title = routine.label === '' ? `Outing ${index + 1}` : routine.label;
  const names = Object.fromEntries(people.map((p, i) => [p.id, p.label || `Person ${i + 1}`]));
  return (
    <div className="entry">
      <div className="entry__head">
        <h3>{title}</h3>
        <button type="button" className="button button--quiet" onClick={onRemove}>
          Remove <span className="visually-hidden">{title}</span>
        </button>
      </div>
      <div className="field-row">
        <Field id={`${id}-kind`} label="Kind of outing">
          {(control) => (
            <select
              {...control}
              value={routine.kind}
              onChange={(e) =>
                onChange({ kind: pick(ROUTINE_KINDS, e.target.value, routine.kind) })
              }
            >
              {optionsFor(ROUTINE_KINDS, ROUTINE_KIND_LABELS)}
            </select>
          )}
        </Field>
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
        <Field id={`${id}-durationMin`} label="Minutes outside">
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="numeric"
              min={1}
              value={numberText(routine.durationMin)}
              onChange={(e) => onChange({ durationMin: e.target.valueAsNumber })}
            />
          )}
        </Field>
      </div>
      <div className="field-row">
        <Field id={`${id}-mode`} label="How it is done">
          {(control) => (
            <select
              {...control}
              value={routine.mode}
              onChange={(e) => onChange({ mode: pick(TRAVEL_MODES, e.target.value, routine.mode) })}
            >
              {optionsFor(TRAVEL_MODES, TRAVEL_MODE_LABELS)}
            </select>
          )}
        </Field>
        <Field
          id={`${id}-distanceKm`}
          label="Distance one way (km)"
          hint="0 if it stays in one place"
        >
          {(control) => (
            <input
              {...control}
              type="number"
              inputMode="decimal"
              min={0}
              step={0.1}
              value={numberText(routine.distanceKm)}
              onChange={(e) => onChange({ distanceKm: e.target.valueAsNumber })}
            />
          )}
        </Field>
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
