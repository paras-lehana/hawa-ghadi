/**
 * Share links for the community notice: Gmail, WhatsApp and one Calendar reminder per window.
 *
 * Responsibility: turn a `CommunityAdvisory` into the ready-to-open links and the plain text the
 * Copy and Print buttons use, through core's no-key link builders (no Google script, no API key,
 * no billing: each link only opens a pre-filled Google or WhatsApp screen the family then sends
 * themselves). Boundary: URL and text construction; nothing is sent from here.
 */
import {
  calendarTemplateLink,
  gmailComposeLink,
  whatsappShareLink,
} from '@hawa-ghadi/core/integrations';
import type { CommunityAdvisory } from '@hawa-ghadi/core/schemas';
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
 * The Gmail compose and WhatsApp links for the notice.
 * @example
 * shareLinks(advisory).whatsapp; // 'https://wa.me/?text=…'
 */
export function shareLinks(advisory: CommunityAdvisory): { gmail: string; whatsapp: string } {
  const body = noticeText(advisory);
  return {
    gmail: gmailComposeLink({ subject: advisory.title, body }),
    whatsapp: whatsappShareLink(body),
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
