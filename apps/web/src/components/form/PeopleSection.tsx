/**
 * The people in the household: a name, an age band and any condition that changes the advice.
 * At least one person stays, up to core's MAX_PEOPLE; removing someone also takes them off their
 * outings.
 */
import type { ReactElement } from 'react';
import { AGE_BANDS, CONDITIONS, MAX_PEOPLE } from '@hawa-ghadi/core/schemas';
import { AGE_BAND_LABELS, CONDITION_LABELS } from '../../lib/labels';
import { Icon } from '../ui/Icon';
import { CheckGroup } from './CheckGroup';
import { Field, SelectField } from './Field';
import { type SectionProps, entryTitle, newPerson, removePerson, replaceAt } from './form-state';

export function PeopleSection({ form, update }: SectionProps): ReactElement {
  return (
    <section className="form-section" aria-labelledby="people-heading">
      <h2 id="people-heading">Who lives here</h2>
      {form.people.map((person, i) => (
        <div key={person.id} className="entry">
          <div className="entry__head">
            <h3>{entryTitle(person.label, 'Person', i)}</h3>
            {form.people.length > 1 ? (
              <button
                type="button"
                className="button button--quiet"
                onClick={() => update((f) => removePerson(f, person.id))}
              >
                Remove{' '}
                <span className="visually-hidden">{entryTitle(person.label, 'person', i)}</span>
              </button>
            ) : null}
          </div>
          <div className="field-row">
            <Field id={`people-${i}-label`} label="Name or relation" hint="Dadi, Riya, me">
              {(control) => (
                <input
                  {...control}
                  type="text"
                  autoComplete="off"
                  value={person.label}
                  onChange={(e) =>
                    update((f) => ({
                      ...f,
                      people: replaceAt(f.people, i, { label: e.target.value }),
                    }))
                  }
                />
              )}
            </Field>
            <SelectField
              id={`people-${i}-ageBand`}
              label="Age"
              values={AGE_BANDS}
              labels={AGE_BAND_LABELS}
              value={person.ageBand}
              onChange={(ageBand) =>
                update((f) => ({ ...f, people: replaceAt(f.people, i, { ageBand }) }))
              }
            />
          </div>
          <CheckGroup
            id={`people-${i}-conditions`}
            legend="Health conditions (optional)"
            values={CONDITIONS}
            labels={CONDITION_LABELS}
            selected={person.conditions}
            onChange={(conditions) =>
              update((f) => ({ ...f, people: replaceAt(f.people, i, { conditions }) }))
            }
          />
        </div>
      ))}
      {form.people.length < MAX_PEOPLE ? (
        <button
          type="button"
          className="button"
          onClick={() => update((f) => ({ ...f, people: [...f.people, newPerson(f.people)] }))}
        >
          <Icon name="plus" /> Add a person
        </button>
      ) : null}
    </section>
  );
}
