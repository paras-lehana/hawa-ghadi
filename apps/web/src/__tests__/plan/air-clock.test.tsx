/**
 * The Air clock tab as a family meets it: the headline in words, the air around home just below
 * it, the dial and its table, a numbered card per outing with both ledgers and "Why this?", each
 * person's day, the calibration chip and "Explain this plan". The plan is core's own; fetch is
 * stubbed only for the explainer. The air map section is a stand-in here: it fetches its own grid
 * and has its own tests (__tests__/map/air-around.test.tsx), and the plan page test runs it whole.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AirClockTab } from '../../components/plan/clock/AirClockTab';
import { CATEGORY_WORDS } from '../../lib/plan/words';
import { forDay } from '../../lib/plan/plan-view';
import { GEMINI_PROVENANCE, jsonResponse, stubFetch } from '../helpers';
import { READING, TODAY, airFor, planFor, sampleHousehold } from './plan-fixture';
import { renderInPlan } from './render-in-plan';

vi.mock('../../components/map/AirAroundYou', async () => {
  const { createElement } = await import('react');
  return {
    AirAroundYou: ({ home }: { readonly home: { readonly name: string } }) =>
      createElement('p', null, `The air map around ${home.name}`),
  };
});

function renderClock(reading = false): void {
  const base = sampleHousehold();
  const household = reading ? { ...base, reading: READING } : base;
  renderInPlan(<AirClockTab plan={planFor(household)} air={airFor(household)} />, household);
}

const plan = planFor(sampleHousehold());

describe('Air clock tab', () => {
  it('puts the air around home between the day’s summary and the dial', () => {
    renderClock();
    const map = screen.getByText(`The air map around ${sampleHousehold().place.name}`);
    const summary = screen.getByRole('heading', { level: 2, name: `Today in ${plan.placeName}` });
    const dial = screen.getByRole('img', { name: /Air clock/ });
    expect(summary.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(map.compareDocumentPosition(dial) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('opens on today with the headline, the estimate in words and the dial', () => {
    renderClock();
    const summary = plan.days[0];
    expect(
      screen.getByRole('heading', { level: 2, name: `Today in ${plan.placeName}` }),
    ).toBeVisible();
    expect(screen.getByText(summary?.headline ?? '')).toBeVisible();
    expect(screen.getByText(/AQI estimate \(CPCB scale\)/)).toBeVisible();
    expect(screen.getAllByText(CATEGORY_WORDS[summary?.category ?? 'good']).length).toBeGreaterThan(
      0,
    );
    const dial = screen.getByRole('img', { name: /Air clock/ });
    expect(dial).toHaveAccessibleName(new RegExp(`${summary?.aqi}`));
    expect(screen.getByRole('button', { name: /today/i })).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches to tomorrow and back', async () => {
    renderClock();
    await userEvent.click(screen.getByRole('button', { name: /tomorrow/i }));
    expect(
      screen.getByRole('heading', { level: 2, name: `Tomorrow in ${plan.placeName}` }),
    ).toBeVisible();
    expect(screen.getByRole('button', { name: /tomorrow/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /today/i })).toHaveAttribute('aria-pressed', 'false');
  });

  it('keeps the hour table closed until asked, then lists every hour of the day', async () => {
    renderClock();
    // The hour table only: "Other options we weighed" tables inside open cards are separate tables.
    expect(screen.queryByRole('table', { name: /hour by hour/i })).not.toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Show as table' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle);
    const table = screen.getByRole('table', { name: /hour by hour/i });
    expect(within(table).getAllByRole('row')).toHaveLength(forDay(plan.hours, 'today').length + 1);
    expect(screen.getByRole('button', { name: 'Hide the table' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
  });

  it('says a walk adds nothing to the street, in words rather than "0 g now → 0 g"', () => {
    renderClock();
    const walk = screen.getAllByRole('article').find((card) => /walk/i.test(card.textContent));
    if (walk === undefined) throw new Error('the sample plans a walk today');
    expect(within(walk).getAllByText('Nothing, now or as suggested')).toHaveLength(2);
  });

  it('gives each outing a numbered card with both ledgers and a "Why this?" that opens', async () => {
    renderClock();
    const decisions = forDay(plan.decisions, 'today');
    const cards = screen.getAllByRole('article');
    expect(cards).toHaveLength(decisions.length);
    const card = cards[0];
    if (card === undefined) throw new Error('the sample plans an outing today');
    expect(within(card).getByRole('heading', { level: 4, name: 'Breathe less' })).toBeVisible();
    expect(within(card).getByRole('heading', { level: 4, name: 'Emit less' })).toBeVisible();
    // The two ledgers are plain sections: four cards must not make eight same-named landmarks.
    expect(screen.queryAllByRole('region', { name: 'Breathe less' })).toHaveLength(0);
    expect(
      within(card).getByRole('heading', { level: 3, name: /^Outing\s*\d+\s*:/ }),
    ).toBeVisible();
    // The reason is also the first line of the opened "Why this?" trace, so take the first match.
    expect(within(card).getAllByText(decisions[0]?.reason ?? '')[0]).toBeVisible();
    await userEvent.click(within(card).getByText('Why this?'));
    const details = card.querySelector('details');
    expect(details).toHaveAttribute('open');
    expect(within(card).getAllByText('Formula').length).toBeGreaterThan(0);
    expect(within(card).getAllByText(/Evidence grade/).length).toBeGreaterThan(0);
  });

  it('shows each person’s whole-day dose with a rough cigarette equivalent', () => {
    renderClock();
    const doses = forDay(plan.doses, 'today');
    const section = screen.getByRole('region', { name: /what each person breathes in today/i });
    expect(within(section).getAllByRole('listitem')).toHaveLength(doses.length);
    expect(within(section).getAllByText(/cigarettes a day \(rough\)/).length).toBe(doses.length);
  });

  it('says the level is the forecast model’s until a reading is given, then shows the factor', () => {
    renderClock(false);
    expect(screen.getByText(/forecast model level/i)).toBeVisible();
    expect(screen.getByRole('link', { name: /add a reading you trust/i })).toHaveAttribute(
      'href',
      '/#reading-heading',
    );
  });

  it('shows "Model × n" and the raw forecast column once a reading calibrates the plan', async () => {
    renderClock(true);
    expect(screen.getByText(/^Model × \d/)).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Show as table' }));
    expect(screen.getByRole('columnheader', { name: /raw forecast/i })).toBeInTheDocument();
  });
});

describe('Explain this plan', () => {
  it('asks only when pressed and shows the paragraphs with who wrote them', async () => {
    const fetchMock = stubFetch(
      jsonResponse({
        paragraphs: ['Keep the walk for the afternoon.'],
        provenance: GEMINI_PROVENANCE,
      }),
    );
    renderClock();
    expect(fetchMock).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Explain this plan' }));
    expect(await screen.findByText('Keep the walk for the afternoon.')).toBeVisible();
    expect(screen.getByText(/gemini-3\.5-flash-lite/)).toBeVisible();
    const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(body).toMatchObject({ day: 'today', today: TODAY });
  });

  it('labels the offline helper and says why', async () => {
    stubFetch(
      jsonResponse({
        paragraphs: ['A plain plan.'],
        provenance: { mode: 'offline', reason: 'daily_quota', models: [], latencyMs: 3, steps: [] },
      }),
    );
    renderClock();
    await userEvent.click(screen.getByRole('button', { name: 'Explain this plan' }));
    expect(
      await screen.findByText(/offline helper \(today’s free AI limit is used up\)/i),
    ).toBeVisible();
  });

  it('tells the family when the explanation could not be made', async () => {
    stubFetch(
      jsonResponse({ error: { code: 'RATE_LIMITED', message: 'Please wait a moment.' } }, 429),
    );
    renderClock();
    await userEvent.click(screen.getByRole('button', { name: 'Explain this plan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Please wait a moment.');
  });
});
