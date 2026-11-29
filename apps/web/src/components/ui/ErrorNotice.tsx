/** An error message in the danger notice style, announced as an alert when it appears. */
import type { ReactElement, ReactNode } from 'react';

export interface ErrorNoticeProps {
  readonly children: ReactNode;
}

export function ErrorNotice({ children }: ErrorNoticeProps): ReactElement {
  return (
    <p className="notice notice--error" role="alert">
      {children}
    </p>
  );
}
