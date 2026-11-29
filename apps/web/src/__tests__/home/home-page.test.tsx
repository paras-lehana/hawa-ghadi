/**
 * The home journey with fetch stubbed: the describe box opens empty and reads only on demand, its
 * review changes nothing until Apply, an incomplete form is refused with the first problem
 * focused, and a sample fills the form while only "Make our plan" opens /plan with the share link.
 */
import type { ReactElement } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { SAMPLES } from '@hawa-ghadi/core/domain';
import { EMPTY_TEXT_MESSAGE } from '../../components/home/DescribeBox';
import { HomePage } from '../../pages/HomePage';
import { HOUSEHOLD_STORAGE_KEY, decodeHousehold } from '../../lib/household-state';
import { GEMINI_PROVENANCE, jsonResponse, renderAt, stubFetch } from '../helpers';

const DRAFT = {
  placeQuery: 'Dwarka',
  people: [
    { label: 'Dadi', ageBand: '61-plus', conditions: ['asthma'] },
    { label: 'Beta', ageBand: '6-10', conditions: [] },
  ],
  routines: [
    {
      kind: 'school-run',
      label: 'School bus',
      peopleLabels: ['Beta'],
      start: '07:15',
      durationMin: 30,
      mode: 'school-bus',
      distanceKm: 4,
      flexible: false,
    },
  ],
  quotes: [{ field: 'people', value: 'Dadi, asthma', quote: 'Dadi ko asthma hai' }],
  missing: ['Your home details'],
};

function PlanProbe(): ReactElement {
  const { hash } = useLocation();
  return <h1>Plan page {hash.startsWith('#h=') ? 'with link' : 'without link'}</h1>;
}

function renderHome(): void {
  renderAt(
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/plan" element={<PlanProbe />} />
    </Routes>,
  );
}

describe('HomePage', () => {
  it('opens with an empty describe box and refuses to read nothing', async () => {
    renderHome();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/cleaner hours/i);
    expect(screen.getByLabelText(/in your own words/i)).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: /read with gemini/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(EMPTY_TEXT_MESSAGE);
    expect(screen.getByLabelText(/in your own words/i)).toHaveFocus();
  });

  it('shows the quoted review and changes the form only on Apply', async () => {
    const fetchMock = stubFetch(
      jsonResponse({ draft: DRAFT, provenance: GEMINI_PROVENANCE }),
      jsonResponse({
        results: [{ name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.59, lon: 77.05 }],
      }),
    );
    renderHome();
    // Paste, not type: a keystroke at a time is slow enough in jsdom to time out on a busy machine.
    await userEvent.click(screen.getByLabelText(/in your own words/i));
    await userEvent.paste('Dadi ko asthma hai. Beta 8 saal ka.');
    await userEvent.click(screen.getByRole('button', { name: /read with gemini/i }));
    const review = await screen.findByRole('region', { name: /what we understood/i });
    expect(screen.getByRole('heading', { name: /what we understood/i })).toHaveFocus();
    expect(review).toHaveTextContent('Dadi ko asthma hai');
    expect(review).toHaveTextContent(/gemini-3\.5-flash-lite/);
    expect(screen.queryByDisplayValue('Dadi')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /apply to the form/i }));
    expect(screen.getByDisplayValue('Dadi')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /name it/i })).toHaveValue('School bus');
    await screen.findByRole('button', { name: /dwarka, delhi, in/i });
    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/places?q=Dwarka');
  });

  it.each([
    ['Describe your family', '#describe'],
    ['Fill in the form', '#household-form'],
  ])('links the hero button "%s" to %s on the page', (name, href) => {
    renderHome();
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    expect(document.querySelector(href)).toBeInTheDocument();
  });

  it('tells the story reading-first, then the air clock', () => {
    renderHome();
    const story = screen.getByRole('region', { name: /what makes it different/i });
    const titles = within(story)
      .getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(titles).toEqual([
      'Your reading sets the level',
      'An air clock for each person',
      'Both sides of every choice',
      'Your own words',
    ]);
  });

  it('refuses an incomplete form with an alert and focuses the first problem', async () => {
    renderHome();
    await userEvent.click(screen.getByRole('button', { name: /make our plan/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/details need attention/i);
    const placeBox = screen.getByLabelText(/search your area/i);
    expect(placeBox).toHaveFocus();
    expect(placeBox).toHaveAttribute('aria-invalid', 'true');
    expect(placeBox).toHaveAccessibleDescription(/choose your place/i);
  });

  it('fills a sample without planning, then plans on Make our plan', async () => {
    const sample = SAMPLES[0];
    renderHome();
    await userEvent.click(screen.getByRole('button', { name: sample?.title ?? '' }));
    expect(screen.getByText(/filled in/i)).toBeInTheDocument();
    expect(screen.queryByText(/plan page/i)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /make our plan/i }));
    expect(await screen.findByRole('heading', { name: 'Plan page with link' })).toBeInTheDocument();
    const stored = window.sessionStorage.getItem(HOUSEHOLD_STORAGE_KEY) ?? '';
    await waitFor(() => expect(decodeHousehold(stored)?.place).toEqual(sample?.household.place));
  });
});
