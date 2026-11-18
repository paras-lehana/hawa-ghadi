/**
 * The household's outings: school runs, commutes, walks, errands, play and outdoor work.
 *
 * Responsibility: list, add (up to core's MAX_ROUTINES) and remove outings; each new outing takes
 * core's default duration and mode for its kind. Boundary: one outing's fields live in RoutineEntry.
 */
import { type ReactElement, useState } from 'react';
import { MAX_ROUTINES, ROUTINE_KINDS, type RoutineKind } from '@hawa-ghadi/core/schemas';
import { ROUTINE_KIND_LABELS } from '../../lib/labels';
import { Icon } from '../ui/Icon';
import { Field, optionsFor, pick } from './Field';
import { type SectionProps, newRoutine, replaceAt } from './form-state';
import { RoutineEntry } from './RoutineEntry';

export function RoutinesSection({ form, update }: SectionProps): ReactElement {
  const [kind, setKind] = useState<RoutineKind>('walk');
  return (
    <section
      id="routines"
      className="form-section"
      aria-labelledby="routines-heading"
      tabIndex={-1}
    >
      <h2 id="routines-heading">Your outings</h2>
      <p className="muted">
        Every trip or stretch outside. Mark the ones whose time can move: those are the ones the
        plan can shift into cleaner air.
      </p>
      {form.routines.map((routine, i) => (
        <RoutineEntry
          key={routine.id}
          routine={routine}
          index={i}
          people={form.people}
          onChange={(patch) => update((f) => ({ ...f, routines: replaceAt(f.routines, i, patch) }))}
          onRemove={() =>
            update((f) => ({ ...f, routines: f.routines.filter((r) => r.id !== routine.id) }))
          }
        />
      ))}
      {form.routines.length < MAX_ROUTINES ? (
        <div className="field-row">
          <Field id="routine-new-kind" label="Add an outing">
            {(control) => (
              <select
                {...control}
                value={kind}
                onChange={(e) => setKind(pick(ROUTINE_KINDS, e.target.value, kind))}
              >
                {optionsFor(ROUTINE_KINDS, ROUTINE_KIND_LABELS)}
              </select>
            )}
          </Field>
          <button
            type="button"
            className="button"
            onClick={() =>
              update((f) => ({
                ...f,
                routines: [...f.routines, newRoutine(f.routines, f.people, kind)],
              }))
            }
          >
            <Icon name="plus" /> Add {ROUTINE_KIND_LABELS[kind].toLowerCase()}
          </button>
        </div>
      ) : null}
    </section>
  );
}
