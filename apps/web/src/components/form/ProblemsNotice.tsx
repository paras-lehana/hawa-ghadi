/** After a refused submit, how many details need attention; nothing while there are none. */
import type { ReactElement } from 'react';
import { ErrorNotice } from '../ui/ErrorNotice';

export interface ProblemsNoticeProps {
  /** How many fields carry a message. */
  readonly count: number;
}

export function ProblemsNotice({ count }: ProblemsNoticeProps): ReactElement | null {
  if (count === 0) return null;
  return (
    <ErrorNotice>
      {count === 1 ? 'One detail needs' : `${count} details need`} attention; the first is
      highlighted.
    </ErrorNotice>
  );
}
