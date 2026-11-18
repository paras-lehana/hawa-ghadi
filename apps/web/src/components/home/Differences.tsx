/**
 * "What makes it different": the product story in the order a family meets it.
 *
 * Responsibility: lead with local truth (your own outdoor reading sets the forecast's level), then
 * the per-person 48-hour air clock with the dose saved on each moved outing, then the two ledgers
 * (said honestly: one family is a small share of a city's air), then the family reader. Boundary:
 * static copy; every claim matches what the plan page does, and no number appears here (the plan
 * shows the real ones, with their sources).
 */
import type { ReactElement } from 'react';

const POINTS = [
  [
    'Your reading sets the level',
    'Forecast models often read lower than city stations in winter. Type in one outdoor reading you trust and every hour is rescaled to it, the correction fading through tomorrow.',
  ],
  [
    'An air clock for each person',
    'Every outing sits on a 48-hour clock. Flexible ones move to a cleaner hour, and each move shows the smoke it keeps out of that person’s lungs.',
  ],
  [
    'Both sides of every choice',
    'What you breathe and what you add to the street, as ranges with the formula and the source. One family is a small share of a city’s air; the community view shows what a group adds up to.',
  ],
  [
    'Your own words',
    'Describe your family in English, Hindi or Hinglish. Gemini fills the form and quotes the words behind each answer, so you can check it before anything changes.',
  ],
] as const;

export function Differences(): ReactElement {
  return (
    <section className="why" aria-labelledby="why-heading">
      <h2 id="why-heading">What makes it different</h2>
      <ol className="plain-list why__list" role="list">
        {POINTS.map(([title, text]) => (
          <li key={title} className="panel">
            <h3>{title}</h3>
            <p>{text}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
