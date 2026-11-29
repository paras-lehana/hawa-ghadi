/**
 * The Leaflet adapter against real Leaflet in jsdom: the squares in core's CPCB colours and the
 * home circle, OpenStreetMap's tiles in the layer the theme's filter reaches, Google's heatmap
 * replacing the squares (and keeping its colours), named zoom buttons and keyboard focus only on a
 * map that can move, "whole area" after zooming, measuring again on a resize, and nothing left
 * behind on destroy. Boundary: jsdom has no layout (nor a ResizeObserver), so the container is
 * given a size and the observer is stubbed where needed.
 */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AQI_CATEGORY_STYLE } from '@hawa-ghadi/core/domain';
import { type MapScene, createMapView } from '../../lib/map/leaflet-adapter';
import { GRID, HOME } from './map-fixture';

const WIDTH = 420;
const HEIGHT = 300;

const SCENE: MapScene = {
  home: HOME,
  cells: GRID.cells,
  stepDeg: GRID.stepDeg,
  heatmap: false,
};

function sizedContainer(): HTMLElement {
  const element = document.createElement('div');
  Object.defineProperty(element, 'clientWidth', { value: WIDTH });
  Object.defineProperty(element, 'clientHeight', { value: HEIGHT });
  document.body.append(element);
  return element;
}

const tileSources = (element: Element): string[] =>
  [...element.querySelectorAll('img.leaflet-tile')].map((tile) => tile.getAttribute('src') ?? '');
const squares = (element: HTMLElement): Element[] => [
  ...element.querySelectorAll('path:not(.map-home)'),
];
const homeShape = (element: HTMLElement): Element | null => element.querySelector('path.map-home');

afterEach(() => {
  document.body.replaceChildren();
});

describe('createMapView', () => {
  it('draws a square per cell in its CPCB colour, the home circle and the basemap', () => {
    const element = sizedContainer();
    createMapView(element, { interactive: true, reducedMotion: true }).show(SCENE);
    expect(squares(element)).toHaveLength(GRID.cells.length);
    const first = GRID.cells[0];
    expect(squares(element)[0]?.getAttribute('fill')).toBe(
      AQI_CATEGORY_STYLE[first?.category ?? 'good'].fill,
    );
    expect(homeShape(element)).not.toBeNull();
    const base = tileSources(element.querySelector('.map-base') ?? element);
    expect(base.length).toBeGreaterThan(0);
    expect(base.every((src) => src.startsWith('https://tile.openstreetmap.org/'))).toBe(true);
  });

  it("shows Google's heatmap instead of the squares, outside the basemap's filter, and back", () => {
    const element = sizedContainer();
    const view = createMapView(element, { interactive: true, reducedMotion: true });
    view.show({ ...SCENE, heatmap: true });
    expect(squares(element)).toHaveLength(0);
    const heatmap = tileSources(element).filter((src) => src.startsWith('/api/air/heatmap/'));
    expect(heatmap.length).toBeGreaterThan(0);
    expect(tileSources(element.querySelector('.map-base') ?? element)).not.toContain(heatmap[0]);
    view.show(SCENE);
    expect(squares(element)).toHaveLength(GRID.cells.length);
  });

  it('gives a moving map named zoom buttons and keyboard focus, and returns to the whole area', async () => {
    const element = sizedContainer();
    const view = createMapView(element, { interactive: true, reducedMotion: true });
    view.show(SCENE);
    const whole = homeShape(element)?.getAttribute('d');
    expect(element).toHaveAttribute('tabindex', '0');
    await userEvent.click(within(element).getByRole('button', { name: 'Zoom in' }));
    expect(homeShape(element)?.getAttribute('d')).not.toBe(whole);
    view.reset();
    expect(homeShape(element)?.getAttribute('d')).toBe(whole);
    expect(within(element).getByRole('button', { name: 'Zoom out' })).toBeInTheDocument();
  });

  it('keeps a still map still: no buttons, no focus stop, centred on home', () => {
    const element = sizedContainer();
    createMapView(element, { interactive: false, reducedMotion: false }).show({
      ...SCENE,
      cells: [],
    });
    expect(within(element).queryAllByRole('button')).toHaveLength(0);
    expect(element).not.toHaveAttribute('tabindex');
    expect(squares(element)).toHaveLength(0);
    expect(homeShape(element)).not.toBeNull();
    expect(tileSources(element).some((src) => src.includes('/11/'))).toBe(true);
  });

  it('measures itself again when its box is resized (a hidden tab shown again)', () => {
    let resized: () => void = () => undefined;
    const watch = vi.fn();
    const stop = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe = watch;
        disconnect = stop;
      },
    );
    const element = sizedContainer();
    const view = createMapView(element, { interactive: true, reducedMotion: true });
    view.show(SCENE);
    expect(watch).toHaveBeenCalledWith(element);
    expect(() => resized()).not.toThrow();
    view.destroy();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('removes the map on destroy, so the container can hold a new one', () => {
    const element = sizedContainer();
    const view = createMapView(element, { interactive: true, reducedMotion: true });
    view.show(SCENE);
    view.destroy();
    expect(element.querySelector('.leaflet-pane')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Zoom in' })).not.toBeInTheDocument();
    const again = createMapView(element, { interactive: true, reducedMotion: true });
    again.show(SCENE);
    expect(squares(element)).toHaveLength(GRID.cells.length);
  });
});
