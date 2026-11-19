/**
 * Tests for the Google and WhatsApp deep links.
 *
 * Responsibility: every builder returns the documented URL, encodes what the user typed (so an
 * ampersand or a hash cannot add a parameter), trims long free text to the link cap without
 * breaking an escape sequence or half an emoji, survives a lone surrogate, falls back to an
 * all-day or undated event on bad input, and only ever points at the five allowed hosts. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import * as links from '../integrations/index.js';

const BASE = { title: 'Walk', isoDate: '2026-11-19', details: 'Cleanest hour' };
const CALENDAR = 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=Walk';
const HUGE = 'हवा साफ़ है 🌫️ '.repeat(1_000);
const ALLOWED_HOSTS = [
  'calendar.google.com',
  'www.google.com',
  'mail.google.com',
  'www.youtube.com',
  'wa.me',
];

describe('link builders return the documented URL', () => {
  it.each([
    [
      'timed event',
      links.calendarTemplateLink({ ...BASE, start: '15:00', end: '15:45' }),
      `${CALENDAR}&dates=20261119T150000/20261119T154500&ctz=Asia/Kolkata&details=Cleanest%20hour`,
    ],
    [
      'all-day event',
      links.calendarTemplateLink(BASE),
      `${CALENDAR}&dates=20261119/20261120&details=Cleanest%20hour`,
    ],
    [
      'month rollover',
      links.calendarTemplateLink({ ...BASE, isoDate: '2026-11-30' }),
      `${CALENDAR}&dates=20261130/20261201&details=Cleanest%20hour`,
    ],
    [
      'bad date',
      links.calendarTemplateLink({ ...BASE, isoDate: '2026-13-40' }),
      `${CALENDAR}&details=Cleanest%20hour`,
    ],
    [
      'bad time falls back to all-day',
      links.calendarTemplateLink({ ...BASE, start: '25:00', end: '26:00' }),
      `${CALENDAR}&dates=20261119/20261120&details=Cleanest%20hour`,
    ],
    [
      'maps search',
      links.mapsSearchLink('metro station near Dwarka'),
      'https://www.google.com/maps/search/?api=1&query=metro%20station%20near%20Dwarka',
    ],
    [
      'maps directions',
      links.mapsDirectionsLink('Dwarka Sector 21 Metro', 'transit'),
      'https://www.google.com/maps/dir/?api=1&destination=Dwarka%20Sector%2021%20Metro&travelmode=transit',
    ],
    [
      'maps directions without a mode',
      links.mapsDirectionsLink('Dwarka'),
      'https://www.google.com/maps/dir/?api=1&destination=Dwarka',
    ],
    [
      'gmail',
      links.gmailComposeLink({ subject: 'Smog advisory', body: 'Namaste' }),
      'https://mail.google.com/mail/?view=cm&fs=1&su=Smog%20advisory&body=Namaste',
    ],
    [
      'gmail with a recipient',
      links.gmailComposeLink({ to: 'a@b.in', subject: 'Hi', body: 'x' }),
      'https://mail.google.com/mail/?view=cm&fs=1&to=a%40b.in&su=Hi&body=x',
    ],
    [
      'mailto',
      links.mailtoLink({ subject: 'Hi', body: 'Namaste' }),
      'mailto:?subject=Hi&body=Namaste',
    ],
    [
      'youtube',
      links.youtubeSearchLink('Corsi-Rosenthal box DIY air filter'),
      'https://www.youtube.com/results?search_query=Corsi-Rosenthal%20box%20DIY%20air%20filter',
    ],
    ['whatsapp', links.whatsappShareLink('Smog notice'), 'https://wa.me/?text=Smog%20notice'],
  ])('%s', (_name, link, expected) => expect(link).toBe(expected));
});

describe('what the user types cannot change the link', () => {
  it('encodes ampersands, hashes and quotes so they add no parameter', () => {
    const link = links.whatsappShareLink('a&b=c#d "e"');
    expect(link).toBe('https://wa.me/?text=a%26b%3Dc%23d%20%22e%22');
    expect(new URL(link).searchParams.get('text')).toBe('a&b=c#d "e"');
    expect(new URL(links.mapsSearchLink('x&api=2')).searchParams.get('api')).toBe('1');
  });

  it('clips a title to one line of 120 characters', () => {
    const link = new URL(links.calendarTemplateLink({ ...BASE, title: 'T'.repeat(500) }));
    expect(link.searchParams.get('text')).toHaveLength(120);
  });
});

describe('long and odd text', () => {
  const builders: readonly (readonly [string, (text: string) => string])[] = [
    ['calendar', (text) => links.calendarTemplateLink({ ...BASE, details: text })],
    ['maps search', links.mapsSearchLink],
    ['maps directions', (text) => links.mapsDirectionsLink(text, 'walking')],
    ['gmail', (text) => links.gmailComposeLink({ subject: 'S', body: text })],
    ['mailto', (text) => links.mailtoLink({ subject: 'S', body: text })],
    ['youtube', links.youtubeSearchLink],
    ['whatsapp', links.whatsappShareLink],
  ];

  it.each(builders)(
    '%s stays within the cap and decodes, for Devanagari text with emoji and a lone surrogate',
    (_name, build) => {
      for (const text of [HUGE, `${HUGE}\uD83D`, '\uDE00 half emoji']) {
        const link = build(text);
        expect(link.length).toBeLessThanOrEqual(links.MAX_LINK_CHARS);
        expect(() => decodeURIComponent(link)).not.toThrow();
      }
      expect(build(HUGE)).toContain(encodeURIComponent('…'));
    },
  );

  it('points only at allowed hosts over https', () => {
    for (const [, build] of builders.filter(([name]) => name !== 'mailto')) {
      const url = new URL(build('x'));
      expect(url.protocol).toBe('https:');
      expect(ALLOWED_HOSTS).toContain(url.host);
    }
  });
});
