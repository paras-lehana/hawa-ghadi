/**
 * The map component around the adapter (mocked here; the adapter has its own tests against real
 * Leaflet): a moving map is a named group with its keys in words and "Show the whole area", a
 * still map is a named picture with no controls, new scenes are shown and unmounting removes the
 * map; the frame holds the map's place while its chunk loads and leaves words if it fails.
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MapCanvas } from '../../components/map/MapCanvas';
import { MapFrame } from '../../components/map/MapFrame';
import { type MapScene, type MapView, createMapView } from '../../lib/map/leaflet-adapter';
import { GRID, HOME } from './map-fixture';

vi.mock('../../lib/map/leaflet-adapter', () => ({ createMapView: vi.fn() }));

const SCENE: MapScene = {
  home: HOME,
  cells: GRID.cells,
  stepDeg: GRID.stepDeg,
  heatmap: false,
};

/** A fresh fake view, returned by the next `createMapView`. */
function fakeView(): MapView {
  const view = { show: vi.fn(), reset: vi.fn(), destroy: vi.fn() };
  vi.mocked(createMapView).mockReset().mockReturnValue(view);
  return view;
}

describe('MapCanvas', () => {
  it('draws a moving map as a named group with its keys in words', async () => {
    const view = fakeView();
    render(<MapCanvas scene={SCENE} interactive label="Air map around Dwarka" boxClass="box" />);
    const map = screen.getByRole('group', { name: 'Air map around Dwarka' });
    expect(map).toHaveAttribute('aria-roledescription', 'map');
    expect(map).toHaveAccessibleDescription(/arrow keys move it/i);
    expect(createMapView).toHaveBeenCalledWith(map, { interactive: true, reducedMotion: false });
    expect(view.show).toHaveBeenCalledWith(SCENE);
    await userEvent.click(screen.getByRole('button', { name: 'Show the whole area' }));
    expect(view.reset).toHaveBeenCalledTimes(1);
  });

  it('draws a still map as a named picture with no controls', () => {
    fakeView();
    render(
      <MapCanvas scene={SCENE} interactive={false} label="Map around Dwarka" boxClass="box" />,
    );
    expect(screen.getByRole('img', { name: 'Map around Dwarka' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows each new scene and removes the map when it goes', () => {
    const view = fakeView();
    const { rerender, unmount } = render(
      <MapCanvas scene={SCENE} interactive label="Air map" boxClass="box" />,
    );
    const withHeatmap = { ...SCENE, heatmap: true };
    rerender(<MapCanvas scene={withHeatmap} interactive label="Air map" boxClass="box" />);
    expect(view.show).toHaveBeenLastCalledWith(withHeatmap);
    unmount();
    expect(view.destroy).toHaveBeenCalledTimes(1);
  });
});

describe('MapFrame', () => {
  it('holds the map’s place while its chunk loads, then shows it', async () => {
    fakeView();
    render(<MapFrame scene={SCENE} interactive label="Air map" boxClass="box" />);
    expect(screen.getByText('Loading the map…')).toBeInTheDocument();
    expect(await screen.findByRole('group', { name: 'Air map' })).toBeInTheDocument();
  });

  it('leaves words, not a broken page, when the map cannot be drawn', async () => {
    vi.mocked(createMapView)
      .mockReset()
      .mockImplementation(() => {
        throw new Error('no canvas');
      });
    // React reports the caught error on the console; the boundary is what is under test.
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    render(<MapFrame scene={SCENE} interactive label="Air map" boxClass="box" />);
    expect(await screen.findByText(/the map could not be drawn here/i)).toBeInTheDocument();
  });
});
