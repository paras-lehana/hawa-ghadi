/**
 * Google and WhatsApp deep links that need no API key, no script and no billing.
 *
 * Responsibility: build the URLs behind "Add to Calendar" (the clean windows), "Directions" and
 * "Nearest metro" (Maps), "Email the notice" (Gmail, with a mailto: fallback), "Watch how to
 * build it" (YouTube search) and "Share on WhatsApp". Every value is URL-encoded and every link
 * is capped at MAX_LINK_CHARS by trimming the free text, never by cutting an escape sequence.
 * Boundary: URL construction only; no network, no keys, and only the text the user chose to share.
 */
import { hhmmSchema, isoDateSchema } from '../schemas/common.js';

const CALENDAR_BASE = 'https://calendar.google.com/calendar/render';
const MAPS_SEARCH_BASE = 'https://www.google.com/maps/search/';
const MAPS_DIRECTIONS_BASE = 'https://www.google.com/maps/dir/';
const GMAIL_BASE = 'https://mail.google.com/mail/';
const YOUTUBE_BASE = 'https://www.youtube.com/results';
const WHATSAPP_BASE = 'https://wa.me/';

/** India has no daylight saving, so a Calendar event carries this zone instead of a UTC offset. */
const CALENDAR_ZONE = 'Asia/Kolkata';
const DATE_PARTS = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Maps URLs must stay under 2,048 characters; 2,000 also suits wa.me and Gmail. */
export const MAX_LINK_CHARS = 2_000;
/** Event titles and subjects are one line; 120 characters leaves room for the details. */
const MAX_TITLE_CHARS = 120;
/** Each trimming pass keeps 90% of the remaining text until the link fits. */
const TRIM_RATIO = 0.9;
const ELLIPSIS = '…';

/** Travel modes the Maps URLs API accepts; two-wheeler suits most Indian trips. */
export const MAPS_TRAVEL_MODES = [
  'driving',
  'walking',
  'bicycling',
  'two-wheeler',
  'transit',
] as const;
export type MapsTravelMode = (typeof MAPS_TRAVEL_MODES)[number];

export interface CalendarEventInput {
  readonly title: string;
  readonly isoDate: string;
  readonly details: string;
  /** With both times the event is timed (an air-clean window); without, it is all-day. */
  readonly start?: string;
  readonly end?: string;
}

export interface MailInput {
  readonly to?: string;
  readonly subject: string;
  readonly body: string;
}

/** A surrogate half without its partner would make encodeURIComponent throw. */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** Well-formed text cut to `max` whole characters (never half an emoji). */
function clip(text: string, max: number): string {
  return Array.from(text.replace(LONE_SURROGATE, '�').trim()).slice(0, max).join('');
}

/** `dates=` value for a calendar day: 20261119 */
function compactDate(isoDate: string): string | undefined {
  const parts = DATE_PARTS.exec(isoDateSchema.safeParse(isoDate).success ? isoDate : '');
  return parts === null ? undefined : `${parts[1]}${parts[2]}${parts[3]}`;
}

/** Floating local time, 20261119T150000. */
function compactTime(day: string, hhmm: string): string {
  return `${day}T${hhmm.replace(':', '')}00`;
}

/** The `dates=` range of an event, all-day (end exclusive) or timed; undefined for a bad date. */
function eventRange(input: CalendarEventInput): string | undefined {
  const day = compactDate(input.isoDate);
  if (day === undefined) return undefined;
  const { start, end } = input;
  if (
    start !== undefined &&
    end !== undefined &&
    hhmmSchema.safeParse(start).success &&
    hhmmSchema.safeParse(end).success
  ) {
    return `${compactTime(day, start)}/${compactTime(day, end)}&ctz=${CALENDAR_ZONE}`;
  }
  const next = new Date(`${input.isoDate}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  const nextDay = compactDate(next.toISOString().slice(0, 10));
  return nextDay === undefined ? undefined : `${day}/${nextDay}`;
}

/**
 * Builds a URL from fixed parts plus one free-text parameter, trimming that text (by whole
 * characters, with an ellipsis) until the URL fits the cap.
 */
function fitLink(prefix: string, suffix: string, text: string): string {
  // Efficiency: one pass when the text fits; otherwise a few 10% trims, never per character.
  let chars = Array.from(clip(text, MAX_LINK_CHARS));
  let candidate = chars.join('');
  const fixed = prefix.length + suffix.length;
  while (chars.length > 0 && fixed + encodeURIComponent(candidate).length > MAX_LINK_CHARS) {
    chars = chars.slice(0, Math.floor(chars.length * TRIM_RATIO));
    candidate = `${chars.join('').trimEnd()}${ELLIPSIS}`;
  }
  return `${prefix}${encodeURIComponent(candidate)}${suffix}`;
}

/**
 * Google Calendar "add event" link; timed when `start` and `end` are given, otherwise all-day.
 * An invalid date still yields a usable link, just without a pre-filled date.
 * @example
 * calendarTemplateLink({ title: 'Walk', isoDate: '2026-11-19', start: '15:00', end: '15:45', details: 'Cleanest hour' });
 * // 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Walk&dates=20261119T150000/20261119T154500&ctz=Asia/Kolkata&details=Cleanest%20hour'
 */
export function calendarTemplateLink(input: CalendarEventInput): string {
  const range = eventRange(input);
  const head = [
    'action=TEMPLATE',
    `text=${encodeURIComponent(clip(input.title, MAX_TITLE_CHARS))}`,
    ...(range === undefined ? [] : [`dates=${range}`]),
  ].join('&');
  return fitLink(`${CALENDAR_BASE}?${head}&details=`, '', input.details);
}

/**
 * Google Maps search link (Maps URLs API, no key).
 * @example
 * mapsSearchLink('metro station near Dwarka'); // 'https://www.google.com/maps/search/?api=1&query=metro%20station%20near%20Dwarka'
 */
export function mapsSearchLink(query: string): string {
  return fitLink(`${MAPS_SEARCH_BASE}?api=1&query=`, '', query);
}

/**
 * Google Maps directions link to a destination, optionally for one travel mode.
 * @example
 * mapsDirectionsLink('Dwarka Sector 21 Metro', 'transit');
 * // 'https://www.google.com/maps/dir/?api=1&destination=Dwarka%20Sector%2021%20Metro&travelmode=transit'
 */
export function mapsDirectionsLink(destination: string, travelMode?: MapsTravelMode): string {
  const mode = travelMode === undefined ? '' : `&travelmode=${travelMode}`;
  return fitLink(`${MAPS_DIRECTIONS_BASE}?api=1&destination=`, mode, destination);
}

/**
 * Gmail compose link with recipient, subject and body pre-filled; the body is trimmed to fit.
 * @example
 * gmailComposeLink({ subject: 'Smog advisory', body: 'Namaste' });
 * // 'https://mail.google.com/mail/?view=cm&fs=1&su=Smog%20advisory&body=Namaste'
 */
export function gmailComposeLink(input: MailInput): string {
  const to =
    input.to === undefined ? '' : `&to=${encodeURIComponent(clip(input.to, MAX_TITLE_CHARS))}`;
  const subject = `&su=${encodeURIComponent(clip(input.subject, MAX_TITLE_CHARS))}`;
  return fitLink(`${GMAIL_BASE}?view=cm&fs=1${to}${subject}&body=`, '', input.body);
}

/**
 * mailto: fallback for mail apps other than Gmail.
 * @example
 * mailtoLink({ subject: 'Hi', body: 'Namaste' }); // 'mailto:?subject=Hi&body=Namaste'
 */
export function mailtoLink(input: MailInput): string {
  const to = input.to === undefined ? '' : encodeURIComponent(clip(input.to, MAX_TITLE_CHARS));
  const subject = encodeURIComponent(clip(input.subject, MAX_TITLE_CHARS));
  return fitLink(`mailto:${to}?subject=${subject}&body=`, '', input.body);
}

/**
 * YouTube search link for a how-to (no embed, no key).
 * @example
 * youtubeSearchLink('Corsi-Rosenthal box DIY air filter'); // 'https://www.youtube.com/results?search_query=Corsi-Rosenthal%20box%20DIY%20air%20filter'
 */
export function youtubeSearchLink(query: string): string {
  return fitLink(`${YOUTUBE_BASE}?search_query=`, '', query);
}

/**
 * WhatsApp share link (wa.me) with the message pre-filled; the user picks the chat.
 * @example
 * whatsappShareLink('Smog notice'); // 'https://wa.me/?text=Smog%20notice'
 */
export function whatsappShareLink(text: string): string {
  return fitLink(`${WHATSAPP_BASE}?text=`, '', text);
}
