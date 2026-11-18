/**
 * Small view for the Indoor tab: purifier hours as readable runs.
 *
 * Responsibility: turn the engine's list of purifier "run on high" hours into runs ("22:00-07:00").
 * Boundary: pure; the hours come from the plan, and no number is invented.
 */
import { clockOf } from '@hawa-ghadi/core';
import {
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
