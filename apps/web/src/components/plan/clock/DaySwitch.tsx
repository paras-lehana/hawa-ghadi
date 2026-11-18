/**
 * The Today / Tomorrow switch above the air clock.
 *
 * Responsibility: two toggle buttons (aria-pressed), each naming its day and date, so the dial and
 * every card below follow the chosen day. Boundary: controlled; the tab owns the chosen day, and a
 * day the forecast does not cover (no tomorrow yet) is simply not offered.
 */
import type { ReactElement } from 'react';
import type { PlanDay } from '@hawa-ghadi/core/schemas';
import { DAY_WORDS, formatShortDate, planDayDate } from '../../../lib/plan/time';

export interface DaySwitchProps {
  readonly days: readonly PlanDay[];
  readonly value: PlanDay;
  readonly today: string;
  readonly onChange: (day: PlanDay) => void;
}

export function DaySwitch({ days, value, today, onChange }: DaySwitchProps): ReactElement {
  return (
    <div role="group" aria-label="Choose the day" className="day-switch print-hide">
      {days.map((day) => (
        <button
          key={day}
          type="button"
          className="day-switch__button"
          aria-pressed={day === value}
          onClick={() => onChange(day)}
        >
          <strong>{DAY_WORDS[day]}</strong>
          <span>{formatShortDate(planDayDate(today, day))}</span>
        </button>
      ))}
    </div>
  );
}
