/**
 * The title block of an inner page: eyebrow, the page's one h1 and a lede. The h1 can take focus
 * from script but is never a Tab stop, so a page change or a new plan can land the reader on it.
 */
import type { ReactElement, ReactNode } from 'react';

export interface PageHeroProps {
  readonly eyebrow: string;
  readonly title: string;
  readonly children: ReactNode;
  /** Lets a page find its heading to move focus to it after an action. */
  readonly headingId?: string;
}

export function PageHero({ eyebrow, title, children, headingId }: PageHeroProps): ReactElement {
  return (
    <div className="page-hero">
      <p className="eyebrow">{eyebrow}</p>
      <h1 id={headingId} tabIndex={-1}>
        {title}
      </h1>
      <p className="lede">{children}</p>
    </div>
  );
}
