/**
 * Responsibility: the shell every page shares — skip link, landmarks, the current page marked in
 * the nav, the theme and motion toggles (applied and remembered), the footer's attribution and
 * boundary, About with its sources and catalog, the 404 page, and focus moving to the new h1.
 * Boundary: renders App in a memory router; fetch is stubbed for the catalog.
 */
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { SOURCES } from '@hawa-ghadi/core/domain';
import { App } from '../../App';
import { MOTION_STORAGE_KEY, THEME_STORAGE_KEY } from '../../lib/preferences';
import { jsonResponse, renderAt, stubFetch } from '../helpers';

const CATALOG = {
  services: [
    {
      id: 'gemini-api',
      name: 'Gemini API',
      status: 'implemented',
      purpose: 'Reads and explains.',
      codePaths: [],
      envVars: [],
    },
  ],
};

describe('app shell', () => {
  it('has a skip link to main, landmarks and the current page marked', () => {
    renderAt(<App />, '/');
    expect(screen.getByRole('link', { name: /skip to main content/i })).toHaveAttribute(
      'href',
      '#main',
    );
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main');
    expect(screen.getByRole('link', { name: 'Family' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'About' })).not.toHaveAttribute('aria-current');
  });

  it('names the brand link by its visible words, with no label that differs (WCAG 2.5.3)', () => {
    renderAt(<App />, '/');
    const brand = screen.getByRole('link', { name: /^Hawa Ghadi/ });
    expect(brand).toHaveAccessibleName(/^Hawa Ghadi\s+हवा घड़ी$/);
    expect(brand).not.toHaveAttribute('aria-label');
    expect(brand).toHaveAttribute('href', '/');
  });

  it('switches and remembers the theme and the motion pause', async () => {
    renderAt(<App />, '/');
    await userEvent.click(screen.getByRole('button', { name: /dark theme/i }));
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(screen.getByRole('button', { name: /dark theme/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await userEvent.click(screen.getByRole('button', { name: /pause animations/i }));
    expect(document.documentElement.dataset['motion']).toBe('paused');
    expect(window.localStorage.getItem(MOTION_STORAGE_KEY)).toBe('paused');
  });

  it('credits the air data and states the medical boundary in the footer', () => {
    renderAt(<App />, '/');
    const footer = screen.getByRole('contentinfo');
    expect(footer).toHaveTextContent(/Open-Meteo Air Quality API/);
    expect(footer).toHaveTextContent(/Copernicus/);
    expect(screen.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute(
      'href',
      'https://creativecommons.org/licenses/by/4.0/',
    );
    expect(screen.getByRole('link', { name: '112' })).toHaveAttribute('href', 'tel:112');
  });

  it('renders About with every source and the Google services catalog', async () => {
    const fetchMock = stubFetch(jsonResponse(CATALOG));
    renderAt(<App />, '/about');
    expect(
      await screen.findByRole('heading', { level: 1, name: /how hawa ghadi works/i }),
    ).toBeInTheDocument();
    for (const source of SOURCES)
      expect(screen.getByRole('link', { name: source.title })).toHaveAttribute('href', source.url);
    expect(await screen.findByRole('heading', { name: 'Gemini API' })).toBeInTheDocument();
    expect(screen.getByText('In use')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/google/services');
  });

  it('says so when the catalog cannot load', async () => {
    stubFetch(jsonResponse({ error: { code: 'INTERNAL', message: 'Catalog unavailable.' } }, 500));
    renderAt(<App />, '/about');
    expect(await screen.findByText('Catalog unavailable.')).toBeInTheDocument();
  });

  it('shows the 404 page for an unknown address and moves focus to the new page', async () => {
    stubFetch(jsonResponse(CATALOG));
    renderAt(<App />, '/no-such-page');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/lost in the haze/i);
    await userEvent.click(screen.getByRole('link', { name: 'How it works' }));
    const heading = await screen.findByRole('heading', { level: 1, name: /how hawa ghadi works/i });
    expect(heading).toHaveFocus();
  });
});
