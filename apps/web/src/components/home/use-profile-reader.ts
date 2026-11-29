/**
 * The request behind "Describe your family": idle, reading, then a draft to review or a message.
 * A newer read aborts an older one, and the draft waits until the family applies or discards it.
 */
import { useState } from 'react';
import type { Language, ProfileDraft, Provenance } from '@hawa-ghadi/core/schemas';
import { readProfile } from '../../lib/api';
import { useLatestRequest } from '../../lib/plan/use-latest-request';

type ReaderState =
  | { readonly status: 'idle' }
  | { readonly status: 'reading' }
  | {
      readonly status: 'ready';
      readonly draft: ProfileDraft;
      readonly provenance: Provenance;
      readonly language: Language;
    }
  | { readonly status: 'error'; readonly message: string };

export interface ProfileReader {
  readonly state: ReaderState;
  readonly read: (text: string, language: Language) => void;
  readonly discard: () => void;
}

/**
 * Reader state for the describe box.
 * @example
 * const reader = useProfileReader();
 * reader.read('Dadi ko asthma hai', 'en');
 */
export function useProfileReader(): ProfileReader {
  const [state, setState] = useState<ReaderState>({ status: 'idle' });
  const run = useLatestRequest();

  function read(text: string, language: Language): void {
    setState({ status: 'reading' });
    run(
      (signal) => readProfile({ text, language }, signal),
      (result) => {
        setState(
          result.ok
            ? {
                status: 'ready',
                draft: result.value.draft,
                provenance: result.value.provenance,
                language,
              }
            : { status: 'error', message: result.error.message },
        );
      },
    );
  }

  return { state, read, discard: () => setState({ status: 'idle' }) };
}
