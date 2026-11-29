/**
 * Small views for the Indoor tab: purifier hours as readable runs, and which habits risk carbon
 * monoxide.
 */
import { clockOf } from '@hawa-ghadi/core';
import { HABIT_PROFILE } from '@hawa-ghadi/core/domain';
import {
  type IndoorHabit,
  MINUTES_PER_DAY,
  MINUTES_PER_HOUR,
  minutesOfDay,
} from '@hawa-ghadi/core/schemas';

/**
 * Hour starts merged into runs, in clock order. A run that crosses midnight appears as two runs,
 * one at each end of the day, which is how a family reads "hours of the day".
 * @example
 * hourRuns(['22:00', '23:00', '00:00', '01:00']); // ['00:00–02:00', '22:00–24:00']
 */
export function hourRuns(starts: readonly string[]): readonly string[] {
  const hours = [
    ...new Set(starts.map((start) => Math.floor(minutesOfDay(start) / MINUTES_PER_HOUR))),
  ].sort((a, b) => a - b);
  const runs: { from: number; to: number }[] = [];
  for (const hour of hours) {
    const last = runs.at(-1);
    if (last !== undefined && last.to === hour) last.to = hour + 1;
    else runs.push({ from: hour, to: hour + 1 });
  }
  return runs.map(({ from, to }) => {
    const end = to * MINUTES_PER_HOUR;
    return `${clockOf(from * MINUTES_PER_HOUR)}–${end >= MINUTES_PER_DAY ? '24:00' : clockOf(end)}`;
  });
}

/**
 * Whether a habit burns fuel indoors that can give off carbon monoxide (core's safety flag).
 * @example
 * isCarbonMonoxideRisk('coal-angithi'); // true
 */
export function isCarbonMonoxideRisk(habit: IndoorHabit): boolean {
  return HABIT_PROFILE[habit].co;
}
