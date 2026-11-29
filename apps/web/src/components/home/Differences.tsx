/**
 * "What makes it different": the product story in the order a family meets it, each point with
 * its icon. No number appears here; the plan page shows the real ones with their sources.
 */
import type { ReactElement } from 'react';
import { Icon } from '../ui/Icon';
import { PanelList } from '../ui/PanelList';
import '../../styles/story.css';

const POINTS = [
  [
    'Your reading sets the level',
    'Forecast models often read lower than city stations in winter. Type in one outdoor reading you trust and every hour is rescaled to it, the correction fading through tomorrow.',
    <Icon name="gauge" badge />,
  ],
  [
    'An air clock for each person',
    'Every outing sits on a 48-hour clock. Flexible ones move to a cleaner hour, and each move shows the smoke it keeps out of that person’s lungs.',
    <Icon name="clock" badge />,
  ],
  [
    'Both sides of every choice',
    'What you breathe and what you add to the street, as ranges with the formula and the source. One family is a small share of a city’s air; the community view shows what a group adds up to.',
    <Icon name="balance" badge />,
  ],
  [
    'Your own words',
    'Describe your family in English, Hindi or Hinglish. Gemini fills the form and quotes the words behind each answer, so you can check it before anything changes.',
    <Icon name="speech" badge />,
  ],
] as const;

export function Differences(): ReactElement {
  return (
    <section className="story differences" aria-labelledby="differences-heading">
      <h2 id="differences-heading">What makes it different</h2>
      <PanelList className="differences__list" panels={POINTS} />
    </section>
  );
}
