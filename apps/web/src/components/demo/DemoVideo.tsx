/**
 * One launch video in the browser's own player (keyboard controls, no autoplay, sound only on
 * play) with its poster and captions track. If the file does not load, the player gives way to a
 * sentence that says so and tells the page, which hides the file's download link too (it would
 * fetch the error page); a missing captions file alone never hides the video.
 */
import type { ReactElement } from 'react';
import type { DemoMedia } from '../../lib/media';
import { ErrorNotice } from '../ui/ErrorNotice';

export const VIDEO_UNAVAILABLE = 'The video is not available right now.';

export interface DemoVideoProps {
  readonly media: DemoMedia;
  /** The player's accessible name. */
  readonly label: string;
  /** 'wide' is 16:9 across the column; 'tall' is 9:16, sized to fit a phone screen. */
  readonly shape: 'wide' | 'tall';
  /** The page's record that the file failed to load: the sentence shows instead of the player. */
  readonly failed: boolean;
  /** Called when the file fails, so the page records it once for the player and its download link. */
  readonly onFail: () => void;
}

export function DemoVideo({ media, label, shape, failed, onFail }: DemoVideoProps): ReactElement {
  if (failed) return <ErrorNotice>{VIDEO_UNAVAILABLE}</ErrorNotice>;
  return (
    <video
      // React shows a lazy page a moment after building it, and the browser starts loading on
      // `src`: a quick 404 can fail the element before it is on the page, when no handler runs.
      ref={(video) => {
        if (video?.error) onFail();
      }}
      className={`demo-video demo-video--${shape}`}
      aria-label={label}
      src={media.video}
      poster={media.poster}
      controls
      preload="metadata"
      playsInline
      onError={onFail}
    >
      <track kind="captions" src={media.captions} srcLang="en" label="English" />
    </video>
  );
}
