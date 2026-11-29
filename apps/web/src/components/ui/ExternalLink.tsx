/**
 * A link that opens another site (Google Calendar, Maps, Gmail, WhatsApp, YouTube) in a new tab,
 * without sending this page's address or giving the new page a handle on this one.
 */
import type { ReactElement, ReactNode } from 'react';

export interface ExternalLinkProps {
  readonly href: string;
  readonly className?: string;
  readonly children: ReactNode;
}

export function ExternalLink({ href, className, children }: ExternalLinkProps): ReactElement {
  return (
    <a className={className} href={href} target="_blank" rel="noreferrer noopener">
      {children}
    </a>
  );
}
