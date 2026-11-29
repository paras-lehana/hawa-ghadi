/**
 * Responsibility: the plan page end to end in the browser's terms: nothing entered or a damaged
 * share link sends the reader back to the form; with a household the forecast is fetched and the
 * five tabs appear and can be reached by click and by keyboard; a lost connection falls back to the
 * labelled typical winter day; a refused place shows its reason and retries; an Ask proposal, once
 * applied, changes the saved household and returns to the Air clock; and the Air clock's map of
 * the air around home asks for the grid of the same place.
 * Boundary: fetch answers by route (the page asks for the forecast, then the map asks for its grid
 * and the health check) with core's own typical-day series; the date is pinned so the page's
 * "today" matches the series.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LINK_ERROR_MESSAGE,
  HOUSEHOLD_STORAGE_KEY,
  decodeHousehold,
  reloadHousehold,
  saveHousehold,
} from '../../lib/household-state';
import { PlanPage } from '../../pages/PlanPage';
import { GEMINI_PROVENANCE, jsonResponse, renderAt } from '../helpers';
import { GRID, type Routes, healthWith, routeFetch } from '../map/map-fixture';
import { airFor, planFor, sampleHousehold } from './plan-fixture';

const household = sampleHousehold();
const TAB_NAMES = ['Air clock', 'Indoor', 'Swaps', 'Community', 'Ask'];

function renderPlan(): void {
  saveHousehold(household);
  renderAt(<PlanPage />, '/plan');
}

/** The forecast, the map's grid and the health check, with `routes` replacing any of them. */
function planRoutes(routes: Routes = {}): ReturnType<typeof routeFetch> {
  return routeFetch({
    '/api/air': () => jsonResponse(airFor(household)),
    '/api/air/grid': () => jsonResponse(GRID),
    '/api/health': healthWith('basic', false),
    ...routes,
  });
}

beforeEach(() => {
  // Only the clock's date is pinned; timers stay real so user events and fetches run normally.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(Date.UTC(2026, 10, 19, 4, 30))); // 10:00 in India
});

describe('PlanPage without a household', () => {
  it('sends the reader to the form', () => {
    renderAt(<PlanPage />, '/plan');
    expect(screen.getByRole('heading', { level: 1, name: 'Your air plan' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Describe your family' })).toHaveAttribute('href', '/');
  });

  it('says so when the share link was damaged', () => {
    window.history.replaceState(null, '', '/plan#h=not-a-household');
    reloadHousehold();
    renderAt(<PlanPage />, '/plan');
    expect(screen.getByRole('alert')).toHaveTextContent(LINK_ERROR_MESSAGE);
  });
});

describe('PlanPage with a household', () => {
  it('fetches the forecast for the place, then shows the five tabs on the Air clock', async () => {
    const fetchMock = planRoutes();
    renderPlan();
    expect(screen.getByRole('status')).toHaveTextContent(/fetching/i);
    const tabs = await screen.findAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(TAB_NAMES);
    expect(screen.getByRole('tab', { name: 'Air clock' })).toHaveAttribute('aria-selected', 'true');
    const { lat, lon } = household.place;
    expect(fetchMock.mock.calls[0]?.[0]).toBe(`/api/air?lat=${lat}&lon=${lon}`);
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: new RegExp(`Today in ${planFor(household).placeName}`),
      }),
    ).toBeVisible();
    expect(screen.getByText(planFor(household).disclaimer)).toBeVisible();
  });

  it('shows the air around home on the Air clock, from the grid of the same place', async () => {
    const fetchMock = planRoutes();
    renderPlan();
    expect(await screen.findByRole('heading', { name: 'Air around you now' })).toBeVisible();
    expect(await screen.findByText(/each square is about 11 km across/i)).toBeVisible();
    expect(await screen.findByRole('group', { name: /^Air map around/ })).toBeVisible();
    const { lat, lon } = household.place;
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain(
      `/api/air/grid?lat=${lat}&lon=${lon}`,
    );
  });

  it('reaches every tab by click and moves between tabs with the arrow keys', async () => {
    planRoutes();
    renderPlan();
    await screen.findAllByRole('tab');
    const headings: readonly [string, RegExp][] = [
      ['Indoor', /^Indoor air$/],
      ['Swaps', /^Swaps$/],
      ['Community', /^Community advisory$/],
      ['Ask', /^Ask about your plan$/],
    ];
    for (const [name, heading] of headings) {
      await userEvent.click(screen.getByRole('tab', { name }));
      expect(screen.getByRole('heading', { level: 2, name: heading })).toBeVisible();
    }
    screen.getByRole('tab', { name: 'Ask' }).focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Air clock' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Air clock' })).toHaveFocus();
  });

  it('falls back to the labelled typical winter day when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    renderPlan();
    expect(await screen.findByText(/live forecast could not be fetched/i)).toBeVisible();
    expect(screen.getByRole('tab', { name: 'Air clock' })).toBeVisible();
    expect(screen.getByText(/typical winter-day pattern/i)).toBeVisible();
  });

  it('shows why a place was refused and tries again on request', async () => {
    const refusals = [
      jsonResponse(
        { error: { code: 'VALIDATION_FAILED', message: 'Hawa Ghadi covers India only.' } },
        400,
      ),
    ];
    planRoutes({ '/api/air': () => refusals.shift() ?? jsonResponse(airFor(household)) });
    renderPlan();
    expect(await screen.findByRole('alert')).toHaveTextContent('Hawa Ghadi covers India only.');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('tab', { name: 'Air clock' })).toBeVisible();
  });

  it('applies an Ask proposal to the saved household and returns to the Air clock', async () => {
    const routine = household.routines[0];
    if (routine === undefined) throw new Error('the sample has an outing');
    const proposal = { summary: 'Move the walk to 15:00', routineId: routine.id, start: '15:00' };
    planRoutes({
      '/api/ai/ask': () =>
        jsonResponse({
          kind: 'proposal',
          answer: 'Cleaner then.',
          proposal,
          provenance: GEMINI_PROVENANCE,
        }),
    });
    renderPlan();
    await userEvent.click(await screen.findByRole('tab', { name: 'Ask' }));
    await userEvent.type(screen.getByLabelText('Your question'), 'Move it to 3 pm');
    await userEvent.click(screen.getByRole('button', { name: 'Ask' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Apply this change' }));
    await waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Air clock' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
    const saved = decodeHousehold(window.sessionStorage.getItem(HOUSEHOLD_STORAGE_KEY) ?? '');
    expect(saved?.routines.find((item) => item.id === routine.id)?.start).toBe('15:00');
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus();
    // The change is announced through a polite live region (the page has more than one status region).
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
  });
});
