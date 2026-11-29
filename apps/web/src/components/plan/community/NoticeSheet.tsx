/**
 * The ready-to-share notice and the four ways to send it: Gmail, WhatsApp, print, copy.
 *
 * Responsibility: show the notice lines as they will read, and offer a Gmail compose link and a
 * WhatsApp share link (both open a pre-filled screen; nothing is sent from here), Print (only this
 * notice goes to paper) and Copy (with a spoken confirmation, or a plain hint when the browser
 * blocks the clipboard). Boundary: draws `CommunityAdvisory.notice`; the text is the engine's.
 */
import { type ReactElement, useState } from 'react';
import type { CommunityAdvisory } from '@hawa-ghadi/core/schemas';
import { noticeText, shareLinks } from '../../../lib/plan/links';
import { printNoticeOnly } from '../../../lib/plan/print-notice';
import { LiveRegion } from '../../ui/LiveRegion';

export interface NoticeSheetProps {
  readonly advisory: CommunityAdvisory;
}

export const COPIED_MESSAGE = 'Notice copied. Paste it into WhatsApp, email or a circular.';
const COPY_BLOCKED_MESSAGE =
  'Your browser did not allow copying. Select the notice text and copy it by hand.';

export function NoticeSheet({ advisory }: NoticeSheetProps): ReactElement {
  const [status, setStatus] = useState('');
  const links = shareLinks(advisory);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(noticeText(advisory));
      setStatus(COPIED_MESSAGE);
    } catch {
      // No clipboard permission, or an insecure page: the text stays selectable on screen.
      setStatus(COPY_BLOCKED_MESSAGE);
    }
  }

  return (
    <section aria-labelledby="notice-heading">
      <h4 id="notice-heading">Notice to share</h4>
      <div className="notice-sheet card">
        {advisory.notice.map((line, index) => (
          <p key={`${index}-${line}`}>{line}</p>
        ))}
      </div>
      <div className="actions print-hide">
        <a className="button" href={links.gmail} target="_blank" rel="noreferrer noopener">
          Open in Gmail
        </a>
        <a className="button" href={links.email}>
          Other email app
        </a>
        <a className="button" href={links.whatsapp} target="_blank" rel="noreferrer noopener">
          Share on WhatsApp
        </a>
        <button type="button" className="button" onClick={printNoticeOnly}>
          Print
        </button>
        <button type="button" className="button" onClick={() => void copy()}>
          Copy the text
        </button>
      </div>
      <LiveRegion message={status} visible />
    </section>
  );
}
