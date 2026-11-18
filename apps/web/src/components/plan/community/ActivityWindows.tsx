/**
 * When the group's outdoor activities should happen, with a Calendar reminder for each.
 *
 * Responsibility: list every activity the organiser chose with the day, the window the engine
 * found in that day's own data, its advice and an "Add to Google Calendar" link (a pre-filled
 * template: nothing is saved until the organiser confirms it in Calendar). Boundary: draws
 * `CommunityAdvisory.activityWindows`; the windows are the engine's.
 */
import type { ReactElement } from 'react';
import type { CommunityAdvisory } from '@hawa-ghadi/core/schemas';
import { reminderLinks } from '../../../lib/plan/links';
import { formatAmount } from '../../../lib/plan/numbers';
import { DAY_WORDS, spanWords } from '../../../lib/plan/time';
import { ACTIVITY_WORDS, CATEGORY_WORDS } from '../../../lib/plan/words';

export interface ActivityWindowsProps {
  readonly advisory: CommunityAdvisory;
  readonly today: string;
}

export function ActivityWindows({ advisory, today }: ActivityWindowsProps): ReactElement {
  const links = reminderLinks(advisory, today);
  return (
    <section aria-labelledby="windows-for-heading">
      <h4 id="windows-for-heading">When to hold activities outdoors</h4>
      <ul className="plain-list activity-list" role="list">
        {advisory.activityWindows.map((entry, index) => {
          const reminder = links[index];
          return (
            <li key={`${entry.activity}-${entry.day}`} className="card">
              <p>
                <strong>{ACTIVITY_WORDS[entry.activity]}</strong>: {DAY_WORDS[entry.day]},{' '}
                {spanWords(entry.window)} (PM2.5 about {formatAmount(entry.window.meanPm25)} µg/m³,{' '}
                {CATEGORY_WORDS[entry.window.category]})
              </p>
              <p>{entry.advice}</p>
              {reminder === undefined ? null : (
                <a
                  className="button"
                  href={reminder.href}
                  target="_blank"
                  rel="noreferrer noopener"
                >
                  Add to Google Calendar
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
