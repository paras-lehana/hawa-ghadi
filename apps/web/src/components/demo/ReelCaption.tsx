/**
 * The reel's caption as it is posted: its paragraphs on the page (the Hindi name marked so a
 * screen reader says it in Hindi) and Copy, which confirms aloud or, when the browser offers no
 * clipboard or blocks it, says how to copy by hand.
 */
import { type ReactElement, useState } from 'react';
import { REEL_CAPTION } from '../../lib/media';
import { LiveRegion } from '../ui/LiveRegion';
import { Words } from '../ui/Words';

export const CAPTION_COPIED = 'Caption copied.';
export const CAPTION_COPY_BY_HAND =
  'This browser did not allow copying. Select the caption above and copy it by hand.';

export function ReelCaption(): ReactElement {
  const [status, setStatus] = useState('');

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(REEL_CAPTION);
      setStatus(CAPTION_COPIED);
    } catch {
      // No clipboard (an insecure page or an old browser) or no permission: the text stays on screen.
      setStatus(CAPTION_COPY_BY_HAND);
    }
  }

  return (
    <section className="demo-caption" aria-labelledby="caption-heading">
      <h2 id="caption-heading">Caption</h2>
      <div className="card demo-caption__text">
        {REEL_CAPTION.split('\n\n').map((paragraph) => (
          <p key={paragraph}>
            <Words text={paragraph} />
          </p>
        ))}
      </div>
      <div className="actions">
        <button type="button" className="button" onClick={() => void copy()}>
          Copy caption
        </button>
      </div>
      <LiveRegion message={status} visible />
    </section>
  );
}
