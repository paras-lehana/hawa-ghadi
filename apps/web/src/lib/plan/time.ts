/**
 * Clock and calendar words for the plan: HH:MM from minutes, the plan day's date, short dates.
 *
 * Responsibility: the web's small time helpers on top of core's `minutesOfDay`, `clockOf` and
 * `addDaysIso`, so no tab keeps its own copy. Boundary: display and link-building only; every date is plain YYYY-MM-DD arithmetic in
 * UTC (no time zone is applied to a calendar day), and the engines never see these helpers.
 */
import { addDaysIso, clockOf } from '@hawa-ghadi/core';
import { MINUTES_PER_HOUR, type PlanDay } from '@hawa-ghadi/core/schemas';

/** The words for the two planned days. */
export const DAY_WORDS: Readonly<Record<PlanDay, string>> = {
  today: 'Today',
  tomorrow: 'Tomorrow',
};

/** Calendar days after today for each planned day. */
const DAY_OFFSET: Readonly<Record<PlanDay, number>> = { today: 0, tomorrow: 1 };

const SHORT_DATE = new Intl.DateTimeFormat('en-IN', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

/**
 * The start of an hour as HH:MM.
 * @example
 * hourStart(7); // '07:00'
 */
export function hourStart(hour: number): string {
  return clockOf(hour * MINUTES_PER_HOUR);
}

/**
 * The calendar date of a planned day.
 * @example
 * planDayDate('2026-11-19', 'tomorrow'); // '2026-11-20'
 */
export function planDayDate(today: string, day: PlanDay): string {
  return addDaysIso(today, DAY_OFFSET[day]);
}

/**
 * A short date for headings.
 * @example
 * formatShortDate('2026-11-19'); // 'Thu, 19 Nov'
 */
export function formatShortDate(isoDate: string): string {
  return SHORT_DATE.format(new Date(`${isoDate}T00:00:00Z`));
}

/**
 * "07:00–09:00" for a window.
 * @example
 * spanWords({ start: '07:00', end: '09:00' }); // '07:00–09:00'
 */
export function spanWords(window: { readonly start: string; readonly end: string }): string {
  return `${window.start}–${window.end}`;
}
