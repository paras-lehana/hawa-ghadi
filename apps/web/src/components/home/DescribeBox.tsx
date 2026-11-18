/**
 * "Describe your family": an empty box for the family's own words (English, Hindi or Hinglish),
 * read by Gemini into a draft they review before anything changes.
 *
 * Responsibility: the text box, the language, "Read with Gemini" with a busy state, an alert for
 * an empty box or a failed read, and the review card; Apply hands the draft to the page. The box
 * opens empty (no example text is ever sent). Boundary: the request lives in use-profile-reader.
 */
import { type ReactElement, useEffect, useState } from 'react';
import {
  LANGUAGES,
  type Language,
  MAX_DESCRIPTION_CHARS,
  type ProfileDraft,
} from '@hawa-ghadi/core/schemas';
import { LANGUAGE_LABELS } from '../../lib/labels';
import { Field, optionsFor, pick } from '../form/Field';
import { focusField } from '../form/form-validation';
import { Icon } from '../ui/Icon';
import { ProfileReview } from './ProfileReview';
import { useProfileReader } from './use-profile-reader';

export const EMPTY_TEXT_MESSAGE = 'Write a few words about your family first.';

export interface DescribeBoxProps {
  readonly onApply: (draft: ProfileDraft, language: Language) => void;
}

export function DescribeBox({ onApply }: DescribeBoxProps): ReactElement {
  const [text, setText] = useState('');
  const [language, setLanguage] = useState<Language>('en');
  const [empty, setEmpty] = useState(false);
  const reader = useProfileReader();
  const { state } = reader;

  useEffect(() => {
    if (state.status === 'ready') document.getElementById('review-heading')?.focus();
  }, [state.status]);

  function read(): void {
    if (text.trim() === '') {
      setEmpty(true);
      focusField('describe-text');
      return;
    }
    setEmpty(false);
    reader.read(text, language);
  }

  return (
    <section id="describe" className="card describe" aria-labelledby="describe-heading">
      <h2 id="describe-heading">Describe your family</h2>
      <Field
        id="describe-text"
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
        <Field id="describe-language" label="Plan language">
          {(control) => (
            <select
              {...control}
              value={language}
              onChange={(e) => setLanguage(pick(LANGUAGES, e.target.value, language))}
            >
              {optionsFor(LANGUAGES, LANGUAGE_LABELS)}
            </select>
          )}
        </Field>
        <button
          type="button"
          className="button button--cta"
          aria-disabled={state.status === 'reading'}
          onClick={state.status === 'reading' ? undefined : read}
        >
          {state.status === 'reading' ? (
            <span className="spinner" aria-hidden="true" />
          ) : (
            <Icon name="sparkle" />
          )}
          {state.status === 'reading' ? 'Reading…' : 'Read with Gemini'}
        </button>
      </div>
      {empty ? (
        <p className="notice notice--error" role="alert">
          {EMPTY_TEXT_MESSAGE}
        </p>
      ) : null}
      {state.status === 'error' ? (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      ) : null}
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
