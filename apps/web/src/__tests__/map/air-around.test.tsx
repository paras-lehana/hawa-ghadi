/**
 * "Air around you now" as a family meets it: loading in words, then the squares around home with
 * what they are, the hour, a key in words and colour, the credits and every square in words with
 * the cleanest and worst named; no grid and a failed grid said in words (with a retry); and
 * Google's heatmap offered only when the server has it, labelled as Google's own scale.
 * Boundary: fetch answers by route; the adapter and the health check are mocked.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AirAroundYou } from '../../components/map/AirAroundYou';
import { type MapView, createMapView } from '../../lib/map/leaflet-adapter';
import { useMapCapabilities } from '../../lib/map/map-capabilities';
import { HEATMAP_CREDIT } from '../../lib/map/tiles';
import { formatShortDate } from '../../lib/plan/time';
import { jsonResponse, renderAt } from '../helpers';
import { GRID, routeFetch } from './map-fixture';

vi.mock('../../lib/map/leaflet-adapter', () => ({ createMapView: vi.fn() }));
vi.mock('../../lib/map/map-capabilities', () => ({ useMapCapabilities: vi.fn() }));

const DWARKA = { name: 'Dwarka', region: 'Delhi', countryCode: 'IN', lat: 28.59, lon: 77.05 };
const HEATMAP_SWITCH = /show google’s heatmap instead/i;

let view: MapView;

beforeEach(() => {
  view = { show: vi.fn(), reset: vi.fn(), destroy: vi.fn() };
  vi.mocked(createMapView).mockReset().mockReturnValue(view);
  vi.mocked(useMapCapabilities).mockReturnValue({ places: 'basic', heatmap: false });
});

/** The grid route: `replies` first, then the fixture grid. */
const gridRoute = (...replies: Response[]) =>
  routeFetch({ '/api/air/grid': () => replies.shift() ?? jsonResponse(GRID) });
/** The credit line under the map (its parts are links, so it is read as a whole). */
const credit = (): HTMLElement | null =>
  screen.getByRole('link', { name: 'OpenStreetMap' }).closest('p');

describe('Air around you now', () => {
  it('says it is loading, then shows the squares with their key, credits and readings', async () => {
    gridRoute();
    renderAt(<AirAroundYou home={DWARKA} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Air around you now' })).toBeVisible();
    expect(screen.getByRole('status')).toHaveTextContent('Loading the air around you…');
    const about = await screen.findByText(/each square is about 11 km across/i);
    expect(about).toHaveTextContent(`07:00 on ${formatShortDate('2026-11-19')}`);
    const key = screen.getByRole('list', { name: /key: aqi estimate, cpcb scale/i });
    expect(within(key).getAllByRole('listitem')).toHaveLength(6);
    expect(within(key).getByText('0–50')).toBeInTheDocument();
    expect(credit()).toHaveTextContent(`© OpenStreetMap contributors · ${GRID.attribution}`);
    expect(screen.getByText(/cleanest nearby/i)).toHaveTextContent(
      /44 km south-west, AQI \d+ \(Satisfactory\), PM2\.5 40 µg\/m³\. Worst: 15 km north-east/,
    );
    const readings = screen.getByText(`Every square in words (${GRID.cells.length})`);
    const items = within(readings.closest('details') ?? document.body).getAllByRole('listitem');
    expect(items).toHaveLength(GRID.cells.length);
    expect(items[0]).toHaveTextContent(/^Your area: AQI/);
    expect(await screen.findByRole('group', { name: 'Air map around Dwarka' })).toBeVisible();
    expect(view.show).toHaveBeenCalledWith(
      expect.objectContaining({ cells: GRID.cells, stepDeg: GRID.stepDeg, heatmap: false }),
    );
    expect(screen.queryByRole('checkbox', { name: HEATMAP_SWITCH })).not.toBeInTheDocument();
  });

  it('says so when there is no air map for the place', async () => {
    gridRoute(jsonResponse({ error: { code: 'NOT_FOUND', message: 'Nothing here.' } }, 404));
    renderAt(<AirAroundYou home={DWARKA} />);
    expect(await screen.findByText(/there is no air map for this place yet/i)).toBeVisible();
  });

  it('says why the map could not load and tries again on request', async () => {
    gridRoute(jsonResponse({ error: { code: 'INTERNAL', message: 'Something broke.' } }, 500));
    renderAt(<AirAroundYou home={DWARKA} />);
    expect(await screen.findByText('The air map could not load: Something broke.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Try the map again' }));
    expect(await screen.findByText(/each square is about 11 km across/i)).toBeVisible();
  });
});

describe("Google's heatmap", () => {
  it('is offered when the server has it, and labelled as Google’s own scale', async () => {
    vi.mocked(useMapCapabilities).mockReturnValue({ places: 'google', heatmap: true });
    gridRoute();
    renderAt(<AirAroundYou home={DWARKA} />);
    const heatmapSwitch = await screen.findByRole('checkbox', { name: HEATMAP_SWITCH });
    await userEvent.click(heatmapSwitch);
    expect(view.show).toHaveBeenLastCalledWith(expect.objectContaining({ heatmap: true }));
    expect(screen.getByText(/the colours now are google’s universal aqi/i)).toBeVisible();
    expect(credit()).toHaveTextContent(HEATMAP_CREDIT);
    expect(screen.queryByRole('list', { name: /key: aqi estimate/i })).not.toBeInTheDocument();
    await userEvent.click(heatmapSwitch);
    expect(view.show).toHaveBeenLastCalledWith(expect.objectContaining({ heatmap: false }));
  });
});
