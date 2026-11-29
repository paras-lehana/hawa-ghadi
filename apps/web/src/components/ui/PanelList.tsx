/** An ordered list of titled panels, such as the About page's method or the home page's story. */
import type { ReactElement } from 'react';

/** One panel: its title and its text. */
type Panel = readonly [title: string, text: string];

export interface PanelListProps {
  /** The list's own class, beside the shared `plain-list`. */
  readonly className: string;
  readonly panels: readonly Panel[];
}

export function PanelList({ className, panels }: PanelListProps): ReactElement {
  return (
    <ol className={`plain-list ${className}`} role="list">
      {panels.map(([title, text]) => (
        <li key={title} className="panel">
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ol>
  );
}
