/**
 * The place box as a combobox over Google's suggestions: asked once after a pause, announced,
 * walked with the arrow keys, chosen with Enter or a press (one session for the suggestions and
 * the details call), closed by Escape, blur or short text; and the basic search kept whole when
 * the server has no Google places, when Google answers 503, and when a call fails otherwise.
 * Boundary: the health check is mocked; fetch answers by route.
 */
import { type ReactElement, useState } from 'react';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Place } from '@hawa-ghadi/core/schemas';
import { PlaceField } from '../../components/form/PlaceField';
import { fetchMapCapabilitiesOnce, placesWentBasic } from '../../lib/map/map-capabilities';
import { jsonResponse, renderAt } from '../helpers';
import { type Routes, routeFetch } from './map-fixture';

vi.mock('../../lib/map/map-capabilities', () => ({
  fetchMapCapabilitiesOnce: vi.fn(),
  placesWentBasic: vi.fn(),
}));

const SUGGESTIONS = [
  { id: 'ChIJ-dwarka', name: 'Dwarka', detail: 'New Delhi, Delhi, India' },
  { id: 'ChIJ-dwarka-gj', name: 'Dwarka', detail: 'Gujarat, India' },
];
const DWARKA = { name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.59, lon: 77.05 };

function Harness(): ReactElement {
  const [place, setPlace] = useState<Place | undefined>(undefined);
  return <PlaceField place={place} onChoose={setPlace} suggestedQuery="" />;
}

const box = (): HTMLElement => screen.getByRole('combobox', { name: /search your area/i });
const sessionOf = (url: string | undefined): string | null =>
  new URL(url ?? '', 'http://localhost').searchParams.get('session');
const callsTo = (fetchMock: ReturnType<typeof routeFetch>, path: string): string[] =>
  fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith(path));
const errorReply = (code: string, message: string, status: number) => () =>
  jsonResponse({ error: { code, message } }, status);

/** Google answers by default; `routes` replace any route. */
function placeRoutes(routes: Routes = {}): ReturnType<typeof routeFetch> {
  return routeFetch({
    '/api/places/suggest': () => jsonResponse({ suggestions: SUGGESTIONS }),
    '/api/places/details': () => jsonResponse({ place: DWARKA }),
    '/api/places': () => jsonResponse({ results: [DWARKA] }),
    ...routes,
  });
}

async function typeAndWait(text: string): Promise<HTMLElement[]> {
  await userEvent.type(box(), text);
  return screen.findAllByRole('option');
}

/** Lets a request that is already answered finish what it does with the answer. */
async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(fetchMapCapabilitiesOnce).mockResolvedValue({ places: 'google', heatmap: false });
});

describe('Google suggestions', () => {
  it('asks once after a pause in typing and announces what it found', async () => {
    const fetchMock = placeRoutes();
    renderAt(<Harness />);
    const options = await typeAndWait('Dwar');
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAccessibleName('Dwarka New Delhi, Delhi, India');
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    expect(box()).toHaveAttribute('aria-controls', screen.getByRole('listbox').id);
    expect(screen.getByText(/2 places found\. Use the up and down arrow keys/)).toBeInTheDocument();
    const asked = callsTo(fetchMock, '/api/places/suggest');
    expect(asked).toHaveLength(1);
    expect(asked[0]).toMatch(/\?q=Dwar&session=[0-9a-f-]{36}$/);
  });

  it('walks the list with the arrow keys and chooses with Enter, in one session', async () => {
    const fetchMock = placeRoutes();
    renderAt(<Harness />);
    const options = await typeAndWait('Dwar');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    expect(box()).toHaveAttribute('aria-activedescendant', options[1]?.id);
    expect(options[1]).toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowUp}{Enter}');
    expect(await screen.findByText('Place: Dwarka, Delhi, IN')).toBeInTheDocument();
    expect(screen.getByText('Place set to Dwarka, Delhi, IN.')).toBeInTheDocument();
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box()).toHaveValue('Dwarka');
    const [details] = callsTo(fetchMock, '/api/places/details');
    expect(details).toContain('id=ChIJ-dwarka&');
    expect(sessionOf(details)).toBe(sessionOf(callsTo(fetchMock, '/api/places/suggest')[0]));
  });

  it('chooses with a press, leaving the focus in the box, and starts a new session after', async () => {
    const fetchMock = placeRoutes();
    renderAt(<Harness />);
    const options = await typeAndWait('Dwar');
    await userEvent.click(options[0] ?? document.body);
    expect(await screen.findByText('Place: Dwarka, Delhi, IN')).toBeInTheDocument();
    expect(box()).toHaveFocus();
    await userEvent.clear(box());
    await typeAndWait('Luck');
    const [first, second] = callsTo(fetchMock, '/api/places/suggest');
    expect(sessionOf(second)).not.toBe(sessionOf(first));
  });

  it('gives a second choice from the same list a session of its own', async () => {
    const fetchMock = placeRoutes();
    renderAt(<Harness />);
    await typeAndWait('Dwar');
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await screen.findByText('Place: Dwarka, Delhi, IN');
    await userEvent.keyboard('{ArrowDown}');
    expect(box()).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(callsTo(fetchMock, '/api/places/details')).toHaveLength(2));
    const [first, second] = callsTo(fetchMock, '/api/places/details');
    expect(sessionOf(second)).not.toBe(sessionOf(first));
  });

  it('closes on Escape and keeps the text; a plain Enter then runs the basic search', async () => {
    const fetchMock = placeRoutes();
    renderAt(<Harness />);
    await typeAndWait('Dwar');
    await userEvent.keyboard('{Escape}');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(box()).toHaveValue('Dwar');
    await userEvent.keyboard('{Enter}');
    const found = await screen.findByRole('list', { name: /places found/i });
    expect(within(found).getByRole('button', { name: 'Dwarka, Delhi, IN' })).toBeVisible();
    expect(callsTo(fetchMock, '/api/places?q=Dwar')).toHaveLength(1);
  });

  it('closes when the text gets too short and when the box loses focus', async () => {
    placeRoutes();
    renderAt(<Harness />);
    await typeAndWait('Dwar');
    await userEvent.type(box(), '{Backspace}{Backspace}{Backspace}');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    await typeAndWait('wa');
    await userEvent.tab();
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('says when Google has no suggestion, leaving Enter to the basic search', async () => {
    placeRoutes({ '/api/places/suggest': () => jsonResponse({ suggestions: [] }) });
    renderAt(<Harness />);
    await userEvent.type(box(), 'Zzz');
    expect(
      await screen.findByText('No suggestions for “Zzz”. Press Enter to search.'),
    ).toBeInTheDocument();
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('says so when the chosen place could not be fetched', async () => {
    placeRoutes({
      '/api/places/details': errorReply('UPSTREAM_FAILURE', 'Places are busy.', 502),
    });
    renderAt(<Harness />);
    const options = await typeAndWait('Dwar');
    await userEvent.click(options[0] ?? document.body);
    expect(await screen.findByText('Places are busy.')).toBeInTheDocument();
    expect(screen.queryByText(/^Place:/)).not.toBeInTheDocument();
    expect(placesWentBasic).not.toHaveBeenCalled();
  });
});

describe('the basic search stays whole', () => {
  it('asks Google nothing while the server has no Google places', async () => {
    vi.mocked(fetchMapCapabilitiesOnce).mockResolvedValue({ places: 'basic', heatmap: false });
    const fetchMock = placeRoutes();
    renderAt(<Harness />);
    await userEvent.type(box(), 'Dwar');
    await waitFor(() => expect(fetchMapCapabilitiesOnce).toHaveBeenCalled());
    await settle();
    expect(callsTo(fetchMock, '/api/places/suggest')).toHaveLength(0);
    await userEvent.keyboard('{Enter}');
    expect(await screen.findByRole('list', { name: /places found/i })).toBeVisible();
  });

  it.each([
    ['suggestions', '/api/places/suggest'],
    ['details', '/api/places/details'],
  ])('steps down to the basic search when Google’s %s answer 503', async (name, path) => {
    placeRoutes({ [path]: errorReply('UNAVAILABLE', 'Switched off.', 503) });
    renderAt(<Harness />);
    await userEvent.type(box(), 'Dwar');
    if (name === 'details')
      await userEvent.click((await screen.findAllByRole('option'))[0] ?? box());
    await waitFor(() => expect(placesWentBasic).toHaveBeenCalledTimes(1));
    expect(box()).toHaveAttribute('aria-expanded', 'false');
  });

  it('stays quiet when a suggestion call fails for another reason', async () => {
    const fetchMock = placeRoutes({
      '/api/places/suggest': errorReply('RATE_LIMITED', 'Slow down.', 429),
    });
    renderAt(<Harness />);
    await userEvent.type(box(), 'Dwar');
    await waitFor(() => expect(callsTo(fetchMock, '/api/places/suggest')).toHaveLength(1));
    await settle();
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Slow down.')).not.toBeInTheDocument();
    expect(placesWentBasic).not.toHaveBeenCalled();
  });

  it('says so when the device does not share its location', async () => {
    const getCurrentPosition = vi.fn((_ok: PositionCallback, fail?: PositionErrorCallback | null) =>
      fail?.({
        code: 1,
        message: 'denied',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      }),
    );
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition },
      configurable: true,
    });
    try {
      renderAt(<Harness />);
      await userEvent.click(screen.getByRole('button', { name: /use my location/i }));
      expect(screen.getByText(/location was not shared/i)).toBeInTheDocument();
    } finally {
      Reflect.deleteProperty(navigator, 'geolocation');
    }
  });
});
