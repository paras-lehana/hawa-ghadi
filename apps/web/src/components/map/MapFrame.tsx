/**
 * Where a map sits on a page: a box of the map's size that holds its place until the map's own
 * chunk (Leaflet and its styles) arrives, so no page pays for Leaflet before a map is on screen and
 * nothing jumps when it appears. A map that fails to load or draw leaves a sentence instead.
 */
import { type ReactElement, Suspense, lazy } from 'react';
import { MapBoundary } from './MapBoundary';
import type { MapCanvasProps } from './MapCanvas';

const MapCanvas = lazy(async () => {
  const module = await import('./MapCanvas');
  return { default: module.MapCanvas };
});

export function MapFrame(props: MapCanvasProps): ReactElement {
  const waiting = (
    <div className={`map-canvas__box map-canvas__box--waiting ${props.boxClass}`}>
      Loading the map…
    </div>
  );
  return (
    <MapBoundary
      fallback={
        <p className="notice">
          The map could not be drawn here. The words beside it still hold everything it shows.
        </p>
      }
    >
      <Suspense fallback={waiting}>
        <MapCanvas {...props} />
      </Suspense>
    </MapBoundary>
  );
}
