/**
 * /demo: the two-minute launch video with its poster, what it shows in words (for anyone who
 * cannot or would rather not watch), the MP4 to download (gone with the player when the file does
 * not load) and the way to the 30-second reel.
 */
import { type ReactElement, useState } from 'react';
import { Link } from 'react-router-dom';
import { DemoVideo } from '../components/demo/DemoVideo';
import { PageHero } from '../components/ui/PageHero';
import { DEMO_VIDEO } from '../lib/media';
import { usePageTitle } from '../lib/use-page-title';
import '../styles/demo.css';

/** The video's story, in the order it plays. */
const SHOWN = [
  'A family described live, typed in Hinglish, in their own words.',
  'Gemini filling in the form from those words for you to check, quoting them for each field.',
  'Google suggesting the place as you type, and a map asking “Is this your area?”.',
  'The air clock, with the cleanest and the worst hours of today and tomorrow.',
  'Gemini explaining the plan in plain words, while code decides every number.',
  'A map of the air around home, square by square.',
  'Dadi’s walk moved to a cleaner hour, and “Why this?”: the rule, the inputs, the formula and the sources.',
  'The indoor plan, the swaps with their two ledgers and the notice for the community.',
  'Ask refusing a medicine question, then proposing a change to the plan that you apply.',
] as const;

export function DemoPage(): ReactElement {
  usePageTitle('Two-minute demo');
  const [failed, setFailed] = useState(false);
  return (
    <div className="container demo">
      <PageHero eyebrow="Demo video" title="Hawa Ghadi in two minutes">
        One family’s day, from their own words to a plan around the cleanest hours, with every
        number explained.
      </PageHero>
      <DemoVideo
        media={DEMO_VIDEO}
        label="Hawa Ghadi in two minutes, the demo video"
        shape="wide"
        failed={failed}
        onFail={() => setFailed(true)}
      />
      <section aria-labelledby="shown-heading">
        <h2 id="shown-heading">What the video shows</h2>
        <ol>
          {SHOWN.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ol>
      </section>
      <div className="actions">
        {failed ? null : (
          <a className="button button--cta" href={DEMO_VIDEO.video} download>
            Download the video (MP4)
          </a>
        )}
        {/* A short link the server redirects to the reel on Instagram, so it is a page load. */}
        <a className="button" href="/demo-reel">
          Watch the 30-second reel on Instagram
        </a>
        <Link className="button" to="/reel">
          Download the reel
        </Link>
      </div>
    </div>
  );
}
