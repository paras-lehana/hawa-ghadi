/**
 * /reel: the 30-second vertical reel with its cover, what it shows in one sentence (for anyone who
 * cannot or would rather not watch), the MP4 to download (gone with the player when the file does
 * not load) and the caption it is posted with, ready to copy. The title, the player and the rest
 * are one grid, so a wide screen can stand the reel beside its title with the whole player in view
 * (demo.css). /demo-reel itself is a short link the server redirects to the reel on Instagram.
 */
import { type ReactElement, useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoVideo } from '../components/demo/DemoVideo';
import { ReelCaption } from '../components/demo/ReelCaption';
import { PageHero } from '../components/ui/PageHero';
import { REEL_VIDEO } from '../lib/media';
import { usePageTitle } from '../lib/use-page-title';
import '../styles/demo.css';

/** The reel's story in the order it plays, in one sentence. */
const REEL_STORY =
  'The question “Can Dadi walk at 6 pm?” on a smoggy day, then Hawa Ghadi reading the family’s Hinglish description, the air clock with the cleanest hours, “Why this?” behind the numbers, a swap with its two ledgers (what you breathe and what you emit), and Ask proposing a change that you apply.';

export function DemoReelPage(): ReactElement {
  usePageTitle('30-second reel');
  const [failed, setFailed] = useState(false);
  return (
    <div className="container demo demo-reel">
      <PageHero eyebrow="Instagram reel" title="The 30-second reel">
        Hawa Ghadi in a vertical video for phones: download it, copy the caption and post it.
      </PageHero>
      <DemoVideo
        media={REEL_VIDEO}
        label="The 30-second reel"
        shape="tall"
        failed={failed}
        onFail={() => setFailed(true)}
      />
      <div className="demo-reel__side">
        <section aria-labelledby="reel-shown-heading">
          <h2 id="reel-shown-heading">What the reel shows</h2>
          <p>{REEL_STORY}</p>
        </section>
        <div className="actions">
          {failed ? null : (
            <a className="button button--cta" href={REEL_VIDEO.video} download>
              Download the reel (MP4)
            </a>
          )}
          <Link className="button" to="/demo">
            Watch the two-minute demo
          </Link>
        </div>
        <ReelCaption />
      </div>
    </div>
  );
}
