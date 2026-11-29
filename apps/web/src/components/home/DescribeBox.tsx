/**
 * "Describe your family": the family's own words (English, Hindi or Hinglish), read by Gemini into
 * a draft they review before anything changes. The box opens empty; no example text is ever sent.
 */
import { type ReactElement, useState } from 'react';
import {
  LANGUAGES,
  type Language,
  MAX_DESCRIPTION_CHARS,
  type ProfileDraft,
} from '@hawa-ghadi/core/schemas';
import { LANGUAGE_LABELS } from '../../lib/labels';
import { Field, SelectField } from '../form/Field';
import { focusField } from '../form/focus-field';
import { ELEMENT_IDS } from '../ui/element-ids';
import { ErrorNotice } from '../ui/ErrorNotice';
import { Icon } from '../ui/Icon';
import { ProfileReview } from './ProfileReview';
import { useProfileReader } from './use-profile-reader';

export const EMPTY_TEXT_MESSAGE = 'Write a few words about your family first.';
const DESCRIPTION_FIELD_ID = 'describe-text';

export interface DescribeBoxProps {
  readonly onApply: (draft: ProfileDraft, language: Language) => void;
}

export function DescribeBox({ onApply }: DescribeBoxProps): ReactElement {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState<Language>('en');
  const [showEmptyAlert, setShowEmptyAlert] = useState(false);
  const reader = useProfileReader();
  const { state } = reader;
  const busy = state.status === 'reading';

  function readDescription(): void {
    if (text.trim() === '') {
      setShowEmptyAlert(true);
      focusField(DESCRIPTION_FIELD_ID);
      return;
    }
    setShowEmptyAlert(false);
    reader.read(text, language);
  }

  return (
    <section id={ELEMENT_IDS.describe} className="card describe" aria-labelledby="describe-heading">
      <h2 id="describe-heading">Describe your family</h2>
      <Field
        id={DESCRIPTION_FIELD_ID}
        label="In your own words"
        hint="Who lives with you, ages, health, daily outings and their times, your home. English, Hindi or Hinglish."
      >
        {(control) => (
          <textarea
            {...control}
            rows={5}
            maxLength={MAX_DESCRIPTION_CHARS}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        )}
      </Field>
      <div className="field-row">
        <SelectField
          id="describe-language"
          label="Plan language"
          values={LANGUAGES}
          labels={LANGUAGE_LABELS}
          value={language}
          onChange={setLanguage}
        />
        <button
          type="button"
          className="button button--cta"
          aria-disabled={busy}
          onClick={busy ? undefined : readDescription}
        >
          {busy ? <span className="spinner" aria-hidden="true" /> : <Icon name="sparkle" />}
          {busy ? 'Reading…' : 'Read with Gemini'}
        </button>
      </div>
      {showEmptyAlert ? <ErrorNotice>{EMPTY_TEXT_MESSAGE}</ErrorNotice> : null}
      {state.status === 'error' ? <ErrorNotice>{state.message}</ErrorNotice> : null}
      {state.status === 'ready' ? (
        <ProfileReview
          draft={state.draft}
          provenance={state.provenance}
          onApply={() => {
            onApply(state.draft, state.language);
            reader.discard();
          }}
          onDiscard={reader.discard}
        />
      ) : null}
    </section>
  );
}
