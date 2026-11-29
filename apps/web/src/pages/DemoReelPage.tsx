/**
 * /demo-reel: the 30-second vertical reel with its cover, the MP4 to download and the caption it
 * is posted with, ready to copy. On a wide screen the caption sits beside the reel.
 */
import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { DemoVideo } from '../components/demo/DemoVideo';
import { ReelCaption } from '../components/demo/ReelCaption';
import { PageHero } from '../components/ui/PageHero';
import { REEL_VIDEO } from '../lib/media';
import { usePageTitle } from '../lib/use-page-title';
import '../styles/demo.css';

export function DemoReelPage(): ReactElement {
  usePageTitle('30-second reel');
  return (
    <div className="container demo">
      <PageHero eyebrow="Instagram reel" title="The 30-second reel">
        Hawa Ghadi in a vertical video for phones: download it, copy the caption and post it.
      </PageHero>
      <div className="demo-reel">
        <DemoVideo media={REEL_VIDEO} label="The 30-second reel" shape="tall" />
        <div className="demo-reel__side">
          <div className="actions">
            <a className="button button--cta" href={REEL_VIDEO.video} download>
              Download the reel (MP4)
            </a>
            <Link className="button" to="/demo">
              Watch the two-minute demo
            </Link>
          </div>
          <ReelCaption />
        </div>
      </div>
    </div>
  );
}
