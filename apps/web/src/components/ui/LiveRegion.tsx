/**
 * A live region for announcements (a recomputed plan, a filled form, a found place).
 *
 * Responsibility: one place that renders `aria-live` text correctly — the region exists from the
 * first render (screen readers ignore regions inserted together with their text) and only its
 * content changes. Boundary: the caller decides what to say and when.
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
