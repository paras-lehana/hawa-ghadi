/**
 * The ready-to-share notice and the ways to send it: Gmail and WhatsApp (each opens a pre-filled
 * screen; nothing is sent from here), any email app, Print (this notice alone) and Copy, which
 * confirms aloud or, when the browser blocks the clipboard, says how to copy by hand.
 */
import { type ReactElement, useState } from 'react';
import type { CommunityAdvisory } from '@hawa-ghadi/core/schemas';
import { noticeText, shareLinks } from '../../../lib/plan/links';
import { printNoticeOnly } from '../../../lib/plan/print-notice';
import { ExternalLink } from '../../ui/ExternalLink';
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
        <ExternalLink className="button" href={links.gmail}>
          Open in Gmail
        </ExternalLink>
        <a className="button" href={links.email}>
          Other email app
        </a>
        <ExternalLink className="button" href={links.whatsapp}>
          Share on WhatsApp
        </ExternalLink>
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
