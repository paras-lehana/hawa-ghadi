/**
 * The "Describe your family" request: idle → reading → a draft to review, or a message.
 *
 * Responsibility: send the family's words to POST /api/ai/read-profile, keep only the latest
 * request (a newer one aborts the older), and hold the draft and its provenance until the family
 * applies or discards it. Boundary: no markup and no form changes; Apply belongs to the page.
 */
import { useEffect, useRef, useState } from 'react';
import type { Language, ProfileDraft, Provenance } from '@hawa-ghadi/core/schemas';
import { readProfile } from '../../lib/api';

export type ReaderState =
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
  const pending = useRef<AbortController | null>(null);

  useEffect(() => () => pending.current?.abort(), []);

  function read(text: string, language: Language): void {
    pending.current?.abort();
    const controller = new AbortController();
    pending.current = controller;
    setState({ status: 'reading' });
    void readProfile({ text, language }, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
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
    });
  }

  return { state, read, discard: () => setState({ status: 'idle' }) };
}
