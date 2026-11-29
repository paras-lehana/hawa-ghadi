/**
 * An ordered list of titled panels, such as the About page's method, the home page's steps or its
 * plan preview; a panel may carry a picture above its title.
 */
import type { ReactElement, ReactNode } from 'react';

/** One panel: its title, its text and, if it has one, its picture. */
type Panel = readonly [title: string, text: string, art?: ReactNode];

export interface PanelListProps {
  /** The list's own class, beside the shared `plain-list`. */
  readonly className: string;
  readonly panels: readonly Panel[];
}

export function PanelList({ className, panels }: PanelListProps): ReactElement {
  return (
    <ol className={`plain-list ${className}`} role="list">
      {panels.map(([title, text, art]) => (
        <li key={title} className="panel">
          {art}
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  );
}
