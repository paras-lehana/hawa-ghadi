/**
 * Title block for inner pages: eyebrow, the page's one h1 and a lede.
 *
 * Responsibility: consistent openings for Plan, About and Not found. The h1 is focusable from
 * script (tabIndex -1, never a Tab stop), so a page change or a new plan can land the reader on
 * it. Boundary: presentation only; the home page has its own hero.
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
