/**
 * The organiser's form: what kind of community, how big, which activities to time and the trip
 * families could switch.
 *
 * Responsibility: hold the two halves in one labelled form, share the draft's setter and hand a
 * submit to the tab; a problem is announced by the tab and focus goes to the first invalid field.
 * Boundary: controlled by the tab, which parses the draft with core's schema; no advisory is built
 * here.
 */
import type { FormEvent, ReactElement } from 'react';
import type { CommunityDraft, CommunityErrors } from '../../../lib/plan/community-form';
import { FormErrorsContext } from '../../form/form-context';
import { CommunityBasics } from './CommunityBasics';
import { CommunityTrips } from './CommunityTrips';

export interface CommunityFormProps {
  readonly draft: CommunityDraft;
  readonly errors: CommunityErrors;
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
