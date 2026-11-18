/**
 * The household form: samples, place, people, outings, home, an optional reading, the plan's
 * language and "Make our plan".
 *
 * Responsibility: compose the sections, validate with core's `householdSchema` on submit, and on
 * a problem announce it (role="alert"), then scroll to, focus and glow the first invalid field;
 * after a first attempt every message updates as the family types. A valid household goes to the
 * caller. Boundary: the state is the page's (the describe box applies drafts to it too).
 */
import { type FormEvent, type ReactElement, useMemo, useState } from 'react';
import { type Household, LANGUAGES } from '@hawa-ghadi/core/schemas';
import { LANGUAGE_LABELS } from '../../lib/labels';
import { LiveRegion } from '../ui/LiveRegion';
import { Field, optionsFor, pick } from './Field';
import { FormErrorsContext } from './form-context';
import type { SectionProps } from './form-state';
import { focusField, validateForm } from './form-validation';
import { HomeSection } from './HomeSection';
import { PeopleSection } from './PeopleSection';
import { PlaceField } from './PlaceField';
import { ReadingSection } from './ReadingSection';
import { RoutinesSection } from './RoutinesSection';
import { SampleButtons } from './SampleButtons';

export const SUBMIT_LABEL = 'Make our plan';

export interface HouseholdFormProps extends SectionProps {
  readonly suggestedQuery: string;
  readonly onSubmit: (household: Household) => void;
}

export function HouseholdForm({
  form,
  update,
  suggestedQuery,
  onSubmit,
}: HouseholdFormProps): ReactElement {
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState('');
  // Efficiency: one schema parse per change, only after a first submit, so messages clear as the
  // family fixes them without validating an untouched form on every keystroke.
  const result = useMemo(() => (tried ? validateForm(form) : undefined), [tried, form]);
  const errors = result === undefined || result.ok ? {} : result.error;
  const problems = Object.keys(errors).length;

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setTried(true);
    const checked = validateForm(form);
    if (checked.ok) {
      onSubmit(checked.value);
      return;
    }
    const first = Object.keys(checked.error)[0];
    if (first !== undefined) focusField(first);
  }

  return (
    <FormErrorsContext value={errors}>
      <form
        id="household-form"
        className="household-form"
        noValidate
        onSubmit={submit}
        aria-labelledby="form-heading"
      >
        <h2 id="form-heading" className="visually-hidden">
          Your family’s details
        </h2>
        <div className="form-section">
          <SampleButtons
            onFill={(household, title) => {
              update(() => household);
              setStatus(`${title} filled in. Check the details, then press ${SUBMIT_LABEL}.`);
            }}
          />
          <LiveRegion message={status} visible />
        </div>
        <PlaceField
          key={suggestedQuery}
          place={form.place}
          suggestedQuery={suggestedQuery}
          onChoose={(place) => update((f) => ({ ...f, place }))}
        />
        <PeopleSection form={form} update={update} />
        <RoutinesSection form={form} update={update} />
        <HomeSection form={form} update={update} />
        <ReadingSection form={form} update={update} />
        <Field id="language" label="Explain our plan in">
          {(control) => (
            <select
              {...control}
              value={form.language}
              onChange={(e) =>
                update((f) => ({ ...f, language: pick(LANGUAGES, e.target.value, f.language) }))
              }
            >
              {optionsFor(LANGUAGES, LANGUAGE_LABELS)}
            </select>
          )}
        </Field>
        {problems === 0 ? null : (
          <p className="notice notice--error" role="alert">
            {problems === 1 ? 'One detail needs' : `${problems} details need`} attention; the first
            is highlighted.
          </p>
        )}
        <button type="submit" className="button button--cta button--large">
          {SUBMIT_LABEL}
        </button>
      </form>
    </FormErrorsContext>
  );
}
