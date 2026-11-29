/**
 * The shell every page shares, rendered through App in a memory router: skip link, landmarks, the
 * current page in the nav, the theme and motion choices (with the theme's cross-fade), the footer's
 * attribution and skyline, About with its sources and catalog (fetch stubbed), the 404 page, and
 * focus moving to the new page's h1.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SOURCES } from '@hawa-ghadi/core/domain';
import { App } from '../../App';
import { sourceAnchorId } from '../../components/ui/element-ids';
import {
  MOTION_STORAGE_KEY,
  THEME_STORAGE_KEY,
  applyStoredPreferences,
} from '../../lib/preferences';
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
    const pause = screen.getByRole('button', { name: /pause animations/i });
    await userEvent.click(pause);
    expect(document.documentElement.dataset['motion']).toBe('paused');
    expect(window.localStorage.getItem(MOTION_STORAGE_KEY)).toBe('paused');
    expect(pause).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(pause);
    expect(document.documentElement.dataset['motion']).toBeUndefined();
    expect(window.localStorage.getItem(MOTION_STORAGE_KEY)).toBe('playing');
  });

  it('cross-fades into the new theme where view transitions exist and motion is welcome', async () => {
    const startViewTransition = vi.fn((update: () => void) => {
      update();
    });
    Object.defineProperty(document, 'startViewTransition', {
      value: startViewTransition,
      configurable: true,
    });
    try {
      renderAt(<App />, '/');
      await userEvent.click(screen.getByRole('button', { name: /dark theme/i }));
      expect(startViewTransition).toHaveBeenCalledTimes(1);
      expect(document.documentElement.dataset['theme']).toBe('dark');
      // Paused animations: the theme switches at once, without the cross-fade.
      document.documentElement.dataset['motion'] = 'paused';
      await userEvent.click(screen.getByRole('button', { name: /dark theme/i }));
      expect(startViewTransition).toHaveBeenCalledTimes(1);
      expect(document.documentElement.dataset['theme']).toBe('light');
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition');
    }
  });

  it('skips the cross-fade when the system asks for reduced motion', async () => {
    const startViewTransition = vi.fn();
    Object.defineProperty(document, 'startViewTransition', {
      value: startViewTransition,
      configurable: true,
    });
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }));
    try {
      renderAt(<App />, '/');
      await userEvent.click(screen.getByRole('button', { name: /dark theme/i }));
      expect(startViewTransition).not.toHaveBeenCalled();
      expect(document.documentElement.dataset['theme']).toBe('dark');
    } finally {
      Reflect.deleteProperty(document, 'startViewTransition');
    }
  });

  it('raises the city’s skyline over the footer, as decoration', () => {
    renderAt(<App />, '/');
    const city = screen.getByRole('contentinfo').querySelector('svg.site-footer__city');
    expect(city).toHaveAttribute('aria-hidden', 'true');
    const [blocks, roofs] = [...(city?.querySelectorAll('path') ?? [])];
    expect(roofs?.getAttribute('d')).toMatch(/^M0 174h14/);
    expect(blocks?.getAttribute('d')).toBe(`${roofs?.getAttribute('d') ?? ''}V200H0z`);
  });

  it('applies the stored theme and motion choices before the app renders', () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    window.localStorage.setItem(MOTION_STORAGE_KEY, 'paused');
    applyStoredPreferences();
    expect(document.documentElement.dataset['theme']).toBe('dark');
    expect(document.documentElement.dataset['motion']).toBe('paused');
    renderAt(<App />, '/');
    for (const name of [/dark theme/i, /pause animations/i])
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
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
    for (const source of SOURCES) {
      const link = screen.getByRole('link', { name: source.title });
      expect(link).toHaveAttribute('href', source.url);
      // "Why this?" links to /about#source-<id>, so each entry carries that id.
      expect(link.closest('li')).toHaveAttribute('id', sourceAnchorId(source.id));
    }
    expect(await screen.findByRole('heading', { name: 'Gemini API' })).toBeInTheDocument();
    expect(screen.getByText('In use')).toBeInTheDocument();
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/google/services');
  });

  it('says so when the catalog cannot load', async () => {
    stubFetch(jsonResponse({ error: { code: 'INTERNAL', message: 'Catalog unavailable.' } }, 500));
    renderAt(<App />, '/about');
    expect(await screen.findByText('Catalog unavailable.')).toBeInTheDocument();
  });

  it('takes the footer link to the sources on About and focuses them', async () => {
    stubFetch(jsonResponse(CATALOG));
    renderAt(<App />, '/');
    const link = screen.getByRole('link', { name: 'Method and sources' });
    expect(link).toHaveAttribute('href', '/about#sources');
    await userEvent.click(link);
    const sources = await screen.findByRole('region', { name: 'Sources' });
    await waitFor(() => expect(sources).toHaveFocus());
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
