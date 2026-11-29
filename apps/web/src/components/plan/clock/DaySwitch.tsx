/**
 * The Today / Tomorrow switch above the air clock: toggle buttons that name each day and its date.
 * A day the forecast does not cover (no tomorrow yet) is simply not offered.
 */
import type { ReactElement } from 'react';
import type { PlanDay } from '@hawa-ghadi/core/schemas';
import { DAY_WORDS, formatShortDate, planDayDate } from '../../../lib/plan/time';
import { usePlanContext } from '../plan-context';

export interface DaySwitchProps {
  readonly days: readonly PlanDay[];
  readonly value: PlanDay;
  readonly onChange: (day: PlanDay) => void;
}

export function DaySwitch({ days, value, onChange }: DaySwitchProps): ReactElement {
  const { today } = usePlanContext();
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
