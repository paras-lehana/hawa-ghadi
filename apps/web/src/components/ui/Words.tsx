/**
 * Text that may be Hindi, marked so a screen reader reads it in the right voice: a mostly Hindi
 * text is one lang="hi" span, and the Hindi words inside an English text get a span each.
 */
import type { ReactElement } from 'react';
import { langOf, scriptRuns } from '../../lib/language';

export interface WordsProps {
  readonly text: string;
}

export function Words({ text }: WordsProps): ReactElement {
  if (langOf(text) === 'hi') return <span lang="hi">{text}</span>;
  return (
    <>
      {scriptRuns(text).map((run, index) =>
        run.hindi ? (
          // Runs never reorder, so position plus text is a stable key.
          <span key={`${String(index)}-${run.text}`} lang="hi">
            {run.text}
          </span>
        ) : (
          run.text
        ),
      )}
    </>
  );
}
