/**
 * A polite live region for announcements. It is on the page from the first render and only its
 * text changes, because screen readers ignore a region that arrives together with its text.
 */
import type { ReactElement } from 'react';

export interface LiveRegionProps {
  readonly message: string;
  /** Show the text instead of hiding it (a status line under a button). */
  readonly visible?: boolean;
}

export function LiveRegion({ message, visible = false }: LiveRegionProps): ReactElement {
  return (
    <p
      className={visible ? 'live-region' : 'visually-hidden'}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {message}
    </p>
  );
}
