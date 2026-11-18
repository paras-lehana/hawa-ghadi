/**
 * Responsibility: the community share links open the right pre-filled screen with the notice's own
 * text, and the six AQI category colours reach the page from core's one table. The advisory is
 * built by core from the sample household's plan; only the community input is pinned.
 * Boundary: no network; links are checked as URLs and the colours as CSS custom properties.
 */
import { render } from '@testing-library/react';
import { type ReactElement, useRef } from 'react';
import { describe, expect, it } from 'vitest';
import { AQI_CATEGORY_STYLE } from '@hawa-ghadi/core/domain';
import { buildAdvisory } from '@hawa-ghadi/core/engine';
import { AQI_CATEGORIES } from '@hawa-ghadi/core/schemas';
import { noticeText, reminderLinks, shareLinks } from '../../lib/plan/links';
import { useCategoryColours } from '../../lib/plan/use-category-colours';
import { COMMUNITY_DEFAULTS, parseCommunityDraft } from '../../lib/plan/community-form';
import { TODAY, planFor, sampleHousehold } from './plan-fixture';

const parsed = parseCommunityDraft({ ...COMMUNITY_DEFAULTS, name: 'Sunrise RWA' });
if (!parsed.ok) throw new Error('the pinned community input must parse');
const advisory = buildAdvisory(parsed.value, planFor(sampleHousehold()));

describe('share links', () => {
  it('carry the whole notice to Gmail and WhatsApp', () => {
    const links = shareLinks(advisory);
    expect(links.gmail.startsWith('https://mail.google.com/mail/')).toBe(true);
    expect(links.whatsapp.startsWith('https://wa.me/')).toBe(true);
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
