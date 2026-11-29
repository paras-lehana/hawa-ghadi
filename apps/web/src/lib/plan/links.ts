/**
 * The plan's outbound links: Gmail, WhatsApp, any email app and one Calendar reminder per window
 * for the community notice, and for each outing a Calendar event at the suggested time plus a
 * Google Maps search for the nearest station when the suggestion is the metro or a bus.
 *
 * Responsibility: build those links and the plain text the Copy and Print buttons use, through
 * core's no-key link builders (no Google script, no API key, no billing: each link only opens a
 * pre-filled Google, WhatsApp or mail screen the family then uses themselves). Boundary: URL and
 * text construction; nothing is sent from here.
 */
import { clockOf } from '@hawa-ghadi/core';
import {
  calendarTemplateLink,
  gmailComposeLink,
  mailtoLink,
  mapsSearchLink,
  whatsappShareLink,
} from '@hawa-ghadi/core/integrations';
import {
  type CommunityAdvisory,
  type Decision,
  type Household,
  type TravelMode,
  minutesOfDay,
} from '@hawa-ghadi/core/schemas';
import { DAY_WORDS, planDayDate, spanWords } from './time';
import { ACTIVITY_WORDS } from './words';

export interface ReminderLink {
  readonly key: string;
  readonly label: string;
  readonly href: string;
}

/**
 * The notice as plain text, one line per row.
 * @example
 * noticeText(advisory); // 'Sunrise RWA: air advisory\nWalks 14:00–15:00 …'
 */
export function noticeText(advisory: CommunityAdvisory): string {
  return advisory.notice.join('\n');
}

/**
 * The Gmail compose, any-email-app and WhatsApp links for the notice.
 * @example
 * shareLinks(advisory).whatsapp; // 'https://wa.me/?text=…'
 */
export function shareLinks(advisory: CommunityAdvisory): {
  gmail: string;
  email: string;
  whatsapp: string;
} {
  const body = noticeText(advisory);
  return {
    gmail: gmailComposeLink({ subject: advisory.title, body }),
    email: mailtoLink({ subject: advisory.title, body }),
    whatsapp: whatsappShareLink(body),
  };
}

/** What to look for on the map when the plan suggests public transport. */
const STATION_SEARCH: Partial<Record<TravelMode, { label: string; query: string }>> = {
  metro: { label: 'Nearest metro station on Google Maps', query: 'metro station near' },
  bus: { label: 'Nearest bus stop on Google Maps', query: 'bus stop near' },
};

export interface OutingLinks {
  readonly calendar: string;
  readonly station?: { readonly label: string; readonly href: string };
}

/**
 * A Google Calendar event for the outing at its suggested time, and a station search when the
 * suggestion is the metro or a bus.
 * @example
 * outingLinks(decision, household, '2026-11-19', 'Dadi walk').calendar; // 'https://calendar.google.com/calendar/render?…'
 */
export function outingLinks(
  decision: Decision,
  household: Household,
  today: string,
  title: string,
): OutingLinks {
  const { suggested } = decision;
  const routine = household.routines.find((entry) => entry.id === decision.routineId);
  const minutes = (routine?.durationMin ?? 0) + suggested.extraMinutes;
  const calendar = calendarTemplateLink({
    title,
    isoDate: planDayDate(today, decision.day),
    start: suggested.start,
    end: clockOf(minutesOfDay(suggested.start) + Math.max(minutes, 1)),
    details: decision.reason,
  });
  const search = STATION_SEARCH[suggested.mode];
  return search === undefined
    ? { calendar }
    : {
        calendar,
        station: {
          label: search.label,
          href: mapsSearchLink(`${search.query} ${household.place.name}`),
        },
      };
}

/**
 * A Google Calendar reminder for each activity window.
 * @example
 * reminderLinks(advisory, '2026-11-19')[0]?.href; // 'https://calendar.google.com/calendar/render?…'
 */
export function reminderLinks(advisory: CommunityAdvisory, today: string): readonly ReminderLink[] {
  return advisory.activityWindows.map((entry) => {
    const activity = ACTIVITY_WORDS[entry.activity];
    const when = `${DAY_WORDS[entry.day]} ${spanWords(entry.window)}`;
    return {
      key: `${entry.activity}-${entry.day}`,
      label: `${activity}, ${when}`,
      href: calendarTemplateLink({
        title: `${activity}: ${advisory.title}`,
        isoDate: planDayDate(today, entry.day),
        details: `${entry.advice} Cleanest window: ${spanWords(entry.window)}.`,
      }),
    };
  });
}
