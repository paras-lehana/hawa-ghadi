/**
 * Responsibility: the form sections as a family edits them — people added, ticked and removed;
 * an outing added with core's defaults, its time made movable; home numbers; the outdoor
 * reading (kinds, sources, a stale day); place search outcomes and "Use my location" rounded to
 * 2 decimals and refused outside India — and the words of the provenance badge.
 * Boundary: HomePage renders the sections; fetch and geolocation are stubbed.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ROUTINE_KIND_DEFAULTS } from '@hawa-ghadi/core/domain';
import type { Provenance } from '@hawa-ghadi/core/schemas';
import { provenanceWords } from '../../components/ui/ProvenanceBadge';
import { FORM_OUTSIDE_INDIA_MESSAGE } from '../../lib/geo';
import { saveHousehold } from '../../lib/household-state';
import { HomePage } from '../../pages/HomePage';
import { jsonResponse, renderAt, sampleHousehold, stubFetch } from '../helpers';

const section = (name: RegExp): HTMLElement => screen.getByRole('region', { name });

/** Makes the browser report a device location, runs the test body, and always removes it again. */
async function withLocation(
  latitude: number,
  longitude: number,
  body: () => Promise<void>,
): Promise<void> {
  const coords: GeolocationCoordinates = {
    latitude,
    longitude,
    accuracy: 30,
    altitude: null,
    altitudeAccuracy: null,
    heading: null,
    speed: null,
    toJSON: () => ({}),
  };
  const position: GeolocationPosition = { coords, timestamp: 0, toJSON: () => ({}) };
  const getCurrentPosition = vi.fn((ok: PositionCallback) => ok(position));
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
  try {
    await body();
  } finally {
    Reflect.deleteProperty(navigator, 'geolocation');
  }
}

describe('form sections', () => {
  it('adds, ticks and removes people', async () => {
    renderAt(<HomePage />);
    const people = section(/who lives here/i);
    await userEvent.click(within(people).getByRole('button', { name: /add a person/i }));
    const names = within(people).getAllByRole('textbox', { name: /name or relation/i });
    await userEvent.type(names[1] ?? document.body, 'Dadi');
    const asthma = within(people).getAllByRole('checkbox', { name: 'Asthma' })[1] ?? document.body;
    await userEvent.click(asthma);
    expect(within(people).getByRole('heading', { name: 'Dadi' })).toBeInTheDocument();
    expect(asthma).toBeChecked();
    await userEvent.click(within(people).getByRole('button', { name: /remove dadi/i }));
    expect(within(people).queryByRole('heading', { name: 'Dadi' })).not.toBeInTheDocument();
  });

  it('adds an outing with core defaults and opens a window when its time can move', async () => {
    renderAt(<HomePage />);
    const outings = section(/your outings/i);
    await userEvent.selectOptions(
      within(outings).getByRole('combobox', { name: /add an outing/i }),
      'commute',
    );
    await userEvent.click(within(outings).getByRole('button', { name: /add commute/i }));
    expect(within(outings).getByRole('spinbutton', { name: /minutes outside/i })).toHaveValue(
      ROUTINE_KIND_DEFAULTS.commute.durationMin,
    );
    await userEvent.click(within(outings).getByRole('checkbox', { name: /time can move/i }));
    expect(within(outings).getByLabelText(/earliest start/i)).toHaveValue('05:00');
    expect(within(outings).getByLabelText(/latest start/i)).toHaveValue('09:00');
    await userEvent.click(within(outings).getByRole('checkbox', { name: /time can move/i }));
    expect(within(outings).queryByLabelText(/earliest start/i)).not.toBeInTheDocument();
    await userEvent.click(within(outings).getByRole('button', { name: /remove outing 1/i }));
    expect(within(outings).queryByRole('spinbutton')).not.toBeInTheDocument();
  });

  it('edits home numbers', async () => {
    renderAt(<HomePage />);
    const cadr = screen.getByRole('spinbutton', { name: /purifier cadr/i });
    await userEvent.clear(cadr);
    await userEvent.type(cadr, '250');
    expect(cadr).toHaveValue(250);
    await userEvent.click(screen.getByRole('checkbox', { name: 'Coal angithi' }));
    expect(screen.getByRole('checkbox', { name: 'Coal angithi' })).toBeChecked();
  });
});

describe('the outdoor reading', () => {
  async function openReading(): Promise<HTMLElement> {
    renderAt(<HomePage />);
    await userEvent.click(screen.getByRole('checkbox', { name: /use a reading from today/i }));
    return section(/a reading you trust/i);
  }

  it('opens dated today, offering only outdoor sources for a PM2.5 value', async () => {
    const reading = await openReading();
    expect(within(reading).getByLabelText(/measured outside/i)).toHaveValue('cpcb-station');
    const sources = within(within(reading).getByLabelText(/measured outside/i)).getAllByRole(
      'option',
    );
    expect(sources.map((option) => option.textContent)).toEqual([
      expect.stringMatching(/CPCB station/),
      expect.stringMatching(/kept outdoors/),
    ]);
    expect(within(reading).queryByText(/is from \d{4}-/)).not.toBeInTheDocument();
  });

  it('makes an AQI number a station reading only, keeping the value and time', async () => {
    const reading = await openReading();
    await userEvent.type(within(reading).getByRole('spinbutton', { name: 'Value' }), '180');
    await userEvent.selectOptions(
      within(reading).getByRole('combobox', { name: /what it shows/i }),
      'aqi',
    );
    expect(within(reading).getByRole('spinbutton', { name: 'Value' })).toHaveValue(180);
    expect(within(reading).queryByLabelText(/measured outside/i)).not.toBeInTheDocument();
    expect(
      within(reading).getByText(/only from the nearest CPCB or SAMEER station/i),
    ).toBeInTheDocument();
    await userEvent.selectOptions(
      within(reading).getByRole('combobox', { name: /what it shows/i }),
      'pm25',
    );
    expect(within(reading).getByLabelText(/measured outside/i)).toHaveValue('cpcb-station');
  });

  it('says so when a saved reading is from another day', () => {
    saveHousehold({
      ...sampleHousehold(),
      reading: {
        kind: 'pm25',
        value: 220,
        date: '2026-01-01',
        at: '07:30',
        source: 'cpcb-station',
      },
    });
    renderAt(<HomePage />);
    expect(
      within(section(/a reading you trust/i)).getByText(/is from 2026-01-01/i),
    ).toBeInTheDocument();
  });
});

describe('place search and location', () => {
  it.each([
    [jsonResponse({ results: [] }), /no place found for “atlantis”/i],
    [
      jsonResponse({ error: { code: 'UPSTREAM_FAILURE', message: 'Search is down.' } }, 502),
      /search is down/i,
    ],
  ])('says what a search found', async (reply, message) => {
    stubFetch(reply);
    renderAt(<HomePage />);
    const box = screen.getByRole('combobox', { name: /search your area/i });
    await userEvent.type(box, 'Atlantis{Enter}');
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('lists the matches for the family to choose from, and picks none itself', async () => {
    stubFetch(
      jsonResponse({
        results: [
          { name: 'Gurugram', region: 'Haryana', countryCode: 'IN', lat: 28.46, lon: 77.03 },
          { name: 'Gurgaon', region: 'Rajasthan', countryCode: 'IN', lat: 26.1, lon: 75.1 },
        ],
      }),
    );
    renderAt(<HomePage />);
    await userEvent.type(
      screen.getByRole('combobox', { name: /search your area/i }),
      'Gurgaon{Enter}',
    );
    const found = within(await screen.findByRole('list', { name: /places found/i }));
    expect(found.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByText(/^Place:/)).not.toBeInTheDocument();
    await userEvent.click(found.getByRole('button', { name: /gurugram, haryana/i }));
    expect(screen.getByText('Place: Gurugram, Haryana, IN')).toBeInTheDocument();
    expect(screen.getByText('Is this your area?')).toBeInTheDocument();
  });

  it('uses a device location rounded to 2 decimals', async () => {
    await withLocation(28.61394, 77.20902, async () => {
      renderAt(<HomePage />);
      await userEvent.click(screen.getByRole('button', { name: /use my location/i }));
      expect(screen.getByText('Place: My location, 28.61, 77.21, IN')).toBeInTheDocument();
    });
  });

  it('refuses a device location outside India and keeps no place', async () => {
    await withLocation(51.50735, -0.12776, async () => {
      renderAt(<HomePage />);
      await userEvent.click(screen.getByRole('button', { name: /use my location/i }));
      expect(screen.getByText(FORM_OUTSIDE_INDIA_MESSAGE)).toBeInTheDocument();
      expect(screen.queryByText(/^Place:/)).not.toBeInTheDocument();
    });
  });

  it('says so when this browser cannot share a location', async () => {
    renderAt(<HomePage />);
    await userEvent.click(screen.getByRole('button', { name: /use my location/i }));
    expect(screen.getByText(/cannot share a location/i)).toBeInTheDocument();
  });
});

describe('provenance words', () => {
  const base: Provenance = {
    mode: 'gemini',
    models: ['gemini-3.5-flash-lite'],
    latencyMs: 3240,
    steps: [],
  };
  const CASES: readonly [Provenance, string][] = [
    [base, 'Gemini · gemini-3.5-flash-lite · 3.2 s'],
    [
      { ...base, steps: [{ name: 'cache', engine: 'cache', ms: 1 }] },
      'Gemini · gemini-3.5-flash-lite · saved answer',
    ],
    [
      { ...base, mode: 'offline', reason: 'daily_quota', models: [] },
      'Offline helper (today’s free AI limit is used up)',
    ],
    [{ ...base, mode: 'offline', models: [] }, 'Offline helper'],
    [
      {
        ...base,
        mode: 'offline',
        models: [],
        steps: [{ name: 'refusal', engine: 'rules', ms: 0 }],
      },
      'Safety rule · never sent to the AI',
    ],
  ];
  it.each(CASES)('%#', (provenance, words) => {
    expect(provenanceWords(provenance)).toBe(words);
  });
});
