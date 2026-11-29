/** The placeholder Suspense shows while a lazily loaded page arrives, announced as a status. */
import type { ReactElement } from 'react';

export interface LoadingFallbackProps {
  readonly label: string;
}

export function LoadingFallback({ label }: LoadingFallbackProps): ReactElement {
  return (
    <p className="loading-fallback" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </p>
  );
}
