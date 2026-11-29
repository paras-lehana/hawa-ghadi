/**
 * The organiser's form: its two halves in one labelled form, sharing the draft's setter and the
 * field errors. Controlled by the tab, which parses the draft and announces any problem.
 */
import type { FormEvent, ReactElement } from 'react';
import type { CommunityDraft } from '../../../lib/plan/community-form';
import { FormErrorsContext } from '../../form/form-context';
import type { FieldErrors } from '../../form/form-validation';
import { CommunityBasics } from './CommunityBasics';
import { CommunityTrips } from './CommunityTrips';

export interface CommunityFormProps {
  readonly draft: CommunityDraft;
  readonly errors: FieldErrors;
  readonly onChange: (next: CommunityDraft) => void;
  readonly onSubmit: () => void;
}

export function CommunityForm({
  draft,
  errors,
  onChange,
  onSubmit,
}: CommunityFormProps): ReactElement {
  const set = <K extends keyof CommunityDraft>(key: K, value: CommunityDraft[K]): void =>
    onChange({ ...draft, [key]: value });
  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    onSubmit();
  }
  return (
    <FormErrorsContext value={errors}>
      <form
        className="form-section community__form"
        noValidate
        onSubmit={submit}
        aria-label="Community details"
      >
        <CommunityBasics draft={draft} set={set} />
        <CommunityTrips draft={draft} set={set} />
        <button type="submit" className="button button--cta">
          Make the advisory
        </button>
      </form>
    </FormErrorsContext>
  );
}
