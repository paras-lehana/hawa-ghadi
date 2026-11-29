/**
 * When each of the group's outdoor activities should happen: the day, the window the engine found
 * in that day's own data, its advice and a pre-filled Google Calendar reminder (nothing is saved
 * until the organiser confirms it in Calendar).
 */
import type { ReactElement } from 'react';
import type { CommunityAdvisory } from '@hawa-ghadi/core/schemas';
import { reminderLinks } from '../../../lib/plan/links';
import { formatAmount } from '../../../lib/plan/numbers';
import { DAY_WORDS, spanWords } from '../../../lib/plan/time';
import { ACTIVITY_WORDS, CATEGORY_WORDS } from '../../../lib/plan/words';
import { ExternalLink } from '../../ui/ExternalLink';
import { usePlanContext } from '../plan-context';

export interface ActivityWindowsProps {
  readonly advisory: CommunityAdvisory;
}

export function ActivityWindows({ advisory }: ActivityWindowsProps): ReactElement {
  const { today } = usePlanContext();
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
                <ExternalLink className="button" href={reminder.href}>
                  Add to Google Calendar
                </ExternalLink>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
