/**
 * Responsibility: the community share links open the right pre-filled screen with the notice's own
 * text, each outing links to a Calendar event at its suggested time (and a station search for the
 * metro or a bus), and the six AQI category colours reach the page from core's one table. The advisory is
 * built by core from the sample household's plan; only the community input is pinned.
 * Boundary: no network; links are checked as URLs and the colours as CSS custom properties.
 */
import { render } from '@testing-library/react';
import { type ReactElement, useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { AQI_CATEGORY_STYLE } from '@hawa-ghadi/core/domain';
import { buildAdvisory } from '@hawa-ghadi/core/engine';
import { AQI_CATEGORIES } from '@hawa-ghadi/core/schemas';
import { noticeText, outingLinks, reminderLinks, shareLinks } from '../../lib/plan/links';
import { useCategoryColours } from '../../lib/plan/use-category-colours';
import { COMMUNITY_DEFAULTS, parseCommunityDraft } from '../../lib/plan/community-form';
import { TODAY, planFor, sampleHousehold } from './plan-fixture';

const parsed = parseCommunityDraft({ ...COMMUNITY_DEFAULTS, name: 'Sunrise RWA' });
if (!parsed.ok) throw new Error('the pinned community input must parse');
const advisory = buildAdvisory(parsed.value, planFor(sampleHousehold()));

describe('outing links', () => {
  const household = sampleHousehold();
  const decision = planFor(household).decisions[0];
  if (decision === undefined) throw new Error('the sample plans an outing');

  it('put the suggested start on the plan day in Google Calendar', () => {
    const { calendar, station } = outingLinks(
      { ...decision, suggested: { ...decision.suggested, mode: 'on-foot' } },
      household,
      TODAY,
      'Walk',
    );
    const url = new URL(calendar);
    expect(url.hostname).toBe('calendar.google.com');
    expect(url.searchParams.get('text')).toBe('Walk');
    expect(url.searchParams.get('dates')).toContain(decision.suggested.start.replace(':', ''));
    expect(station).toBeUndefined();
  });

  it.each([
    ['metro', 'metro station near'],
    ['bus', 'bus stop near'],
  ] as const)('add a Google Maps search when the suggestion is the %s', (mode, query) => {
    const links = outingLinks(
      { ...decision, suggested: { ...decision.suggested, mode } },
      household,
      TODAY,
      'Commute',
    );
    const href = links.station?.href ?? '';
    expect(new URL(href).hostname).toBe('www.google.com');
    expect(decodeURIComponent(href)).toContain(`${query} ${household.place.name}`);
  });
});

describe('share links', () => {
  it('carry the whole notice to Gmail and WhatsApp', () => {
    const links = shareLinks(advisory);
    expect(links.gmail.startsWith('https://mail.google.com/mail/')).toBe(true);
    expect(links.whatsapp.startsWith('https://wa.me/')).toBe(true);
    expect(links.email.startsWith('mailto:')).toBe(true);
    expect(decodeURIComponent(links.whatsapp)).toContain(advisory.notice[0] ?? '');
    expect(noticeText(advisory).split('\n')).toEqual(advisory.notice);
  });

  it('make one Calendar reminder per activity window, on the right day', () => {
    const reminders = reminderLinks(advisory, TODAY);
    expect(reminders).toHaveLength(advisory.activityWindows.length);
    for (const reminder of reminders) {
      expect(reminder.href.startsWith('https://calendar.google.com/calendar/render')).toBe(true);
      expect(reminder.href).toMatch(/dates=202611(19|20)/);
    }
  });
});

function Probe(): ReactElement {
  const root = useRef<HTMLDivElement>(null);
  useCategoryColours(root);
  return <div ref={root} data-testid="root" />;
}

describe('category colours', () => {
  it('puts every category’s fill, ink and theme-aware text colour on the page root', () => {
    const { getByTestId } = render(<Probe />);
    const style = getByTestId('root').style;
    for (const category of AQI_CATEGORIES) {
      const palette = AQI_CATEGORY_STYLE[category];
      expect(style.getPropertyValue(`--aqi-${category}-fill`)).toBe(palette.fill);
      expect(style.getPropertyValue(`--aqi-${category}-on`)).toBe(palette.onFill);
      expect(style.getPropertyValue(`--aqi-${category}-text`)).toBe(
        `light-dark(${palette.textLight}, ${palette.textDark})`,
      );
    }
  });
});
