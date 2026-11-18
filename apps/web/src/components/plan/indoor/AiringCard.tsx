/**
 * When to open the windows: the cleanest short slot of each day.
 *
 * Responsibility: list the airing windows the engine chose from the day's own hourly data, how long
 * to keep the windows open, and the Health Ministry's (NCDC) midday advice they are compared with.
 * Boundary: draws `IndoorPlan.airing`; never picks a time itself.
 */
import type { ReactElement } from 'react';
import type { IndoorPlan } from '@hawa-ghadi/core/schemas';
import { formatAmount } from '../../../lib/plan/numbers';
import { DAY_WORDS, spanWords } from '../../../lib/plan/time';
import { AIRING_NOTE, CATEGORY_WORDS } from '../../../lib/plan/words';

export interface AiringCardProps {
  readonly indoor: IndoorPlan;
}

export function AiringCard({ indoor }: AiringCardProps): ReactElement {
  return (
    <section className="card" aria-labelledby="airing-heading">
      <h3 id="airing-heading">Open the windows</h3>
      {indoor.airing.length === 0 ? (
        <p>No daytime half hour is clean enough to air the rooms; keep the windows shut today.</p>
      ) : (
        <>
          <ul>
            {indoor.airing.map((slot) => (
              <li key={slot.day}>
                <strong>
                  {DAY_WORDS[slot.day]}, {spanWords(slot)}
                </strong>
                : PM2.5 about {formatAmount(slot.meanPm25)} µg/m³ ({CATEGORY_WORDS[slot.category]})
              </li>
            ))}
          </ul>
          <p>Keep the windows open for about {indoor.airingMinutes} minutes, then shut them.</p>
        </>
      )}
      <p className="muted">{AIRING_NOTE}</p>
    </section>
  );
}
