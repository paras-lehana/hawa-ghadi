/**
 * The one module that talks to Leaflet: it turns a map scene (home, the air grid and Google's
 * heatmap on or off) into tiles, squares and a marker.
 *
 * Responsibility: make a Leaflet map with the app's rules (OpenStreetMap tiles in a layer the
 * theme's filter can reach, SVG squares in core's CPCB colours, a circle for home, named zoom
 * buttons, keyboard panning, no wheel zoom that steals the page's scrolling, no animation when
 * motion is reduced), redraw only what a new scene changes, and remove it all on destroy.
 * Boundary: Leaflet and its stylesheet are imported here and nowhere else, so only the lazy map
 * chunk carries them and component tests mock this module.
 */
import 'leaflet/dist/leaflet.css';
import {
  type LatLngBoundsLiteral,
  SVG,
  circleMarker,
  layerGroup,
  map as leafletMap,
  rectangle,
  tileLayer,
} from 'leaflet';
import type { AirGridCell } from '@hawa-ghadi/core/schemas';
import { type MapBox, type MapPoint, cellBox, cellColour, gridBox } from './grid-view';
import { BASE_TILE_URL, HEATMAP_TILE_URL, HOME_ZOOM, MAP_ZOOM } from './tiles';

/** Everything one map shows. */
export interface MapScene {
  readonly home: MapPoint;
  /** The air grid's cells (none for the place preview) and the spacing of their centres. */
  readonly cells: readonly AirGridCell[];
  readonly stepDeg: number;
  /** Google's heatmap instead of the squares. */
  readonly heatmap: boolean;
}

export interface MapViewOptions {
  /** A map a family can zoom and pan, or a still picture. */
  readonly interactive: boolean;
  readonly reducedMotion: boolean;
}

/** A live map: show a scene, go back to the whole area, or remove it. */
export interface MapView {
  readonly show: (scene: MapScene) => void;
  readonly reset: () => void;
  readonly destroy: () => void;
}

/** The squares tint the basemap without hiding its roads and names. */
const CELL_STYLE = { weight: 1, opacity: 0.7, fillOpacity: 0.45 } as const;
/** Google's heatmap lets the roads show through too. */
const HEATMAP_OPACITY = 0.75;
const HOME_RADIUS_PX = 8;
/** A little room around the grid, so its edge squares are not cut by the frame. */
const FIT_PADDING_PX = 8;

function toBounds(box: MapBox): LatLngBoundsLiteral {
  return [
    [box.south, box.west],
    [box.north, box.east],
  ];
}

/** True when the new scene is somewhere else (another home or another grid). */
function moved(before: MapScene | undefined, after: MapScene): boolean {
  return (
    before === undefined ||
    before.cells !== after.cells ||
    before.home.lat !== after.home.lat ||
    before.home.lon !== after.home.lon
  );
}

/**
 * Makes a map in `container` and returns its controls.
 * @example
 * const view = createMapView(element, { interactive: true, reducedMotion: false });
 * view.show({ home, cells: grid.cells, stepDeg: grid.stepDeg, heatmap: false });
 */
export function createMapView(container: HTMLElement, options: MapViewOptions): MapView {
  const { interactive, reducedMotion } = options;
  const map = leafletMap(container, {
    // SVG shapes take their colours as attributes, which the strict CSP allows.
    renderer: new SVG(),
    attributionControl: false,
    zoomControl: interactive,
    keyboard: interactive,
    dragging: interactive,
    touchZoom: interactive,
    doubleClickZoom: interactive,
    scrollWheelZoom: false,
    boxZoom: false,
    zoomAnimation: !reducedMotion,
    fadeAnimation: !reducedMotion,
    markerZoomAnimation: !reducedMotion,
    inertia: !reducedMotion,
    minZoom: MAP_ZOOM.min,
    maxZoom: MAP_ZOOM.max,
  });
  // The class lets map.css grey the basemap by day and darken it by night; the heatmap keeps
  // Google's own colours.
  tileLayer(BASE_TILE_URL, { className: 'map-base' }).addTo(map);
  const heatmap = tileLayer(HEATMAP_TILE_URL, { opacity: HEATMAP_OPACITY });
  // The shapes join the map in `show`, after it has a view: Leaflet draws a shape only once its
  // renderer is on a map that has one.
  const squares = layerGroup();
  const home = circleMarker([0, 0], {
    radius: HOME_RADIUS_PX,
    className: 'map-home',
    interactive: false,
  });
  // A map drawn in a hidden tab has no size; it measures itself again when it is shown.
  const resize =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => map.invalidateSize());
  resize?.observe(container);
  let shown: MapScene | undefined;

  // Programmatic moves never animate: there is no fly-to to sit through, reduced motion or not.
  function frame(scene: MapScene): void {
    if (scene.cells.length === 0) {
      map.setView([scene.home.lat, scene.home.lon], HOME_ZOOM, { animate: false });
      return;
    }
    const padding: [number, number] = [FIT_PADDING_PX, FIT_PADDING_PX];
    map.fitBounds(toBounds(gridBox(scene)), { animate: false, padding });
  }

  function drawSquares(scene: MapScene): void {
    squares.clearLayers();
    for (const cell of scene.cells) {
      const colour = cellColour(cell.category);
      const style = { ...CELL_STYLE, color: colour, fillColor: colour, interactive: false };
      squares.addLayer(rectangle(toBounds(cellBox(cell, scene.stepDeg)), style));
    }
  }

  return {
    show(scene) {
      if (moved(shown, scene)) frame(scene);
      if (shown?.cells !== scene.cells) drawSquares(scene);
      home.setLatLng([scene.home.lat, scene.home.lon]).addTo(map);
      if (scene.heatmap) {
        squares.remove();
        heatmap.addTo(map);
      } else {
        heatmap.remove();
        squares.addTo(map);
      }
      shown = scene;
    },
    reset() {
      if (shown !== undefined) frame(shown);
    },
    destroy() {
      resize?.disconnect();
      map.remove();
    },
  };
}
