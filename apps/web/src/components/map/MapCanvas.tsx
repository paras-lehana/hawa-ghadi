/**
 * The map itself, in its own lazy chunk with Leaflet: a still picture (the place preview) or a
 * map a family can zoom and pan with buttons, keys or a finger (the air map).
 *
 * Responsibility: mount one map view on its box, show each new scene, give a moving map its keys
 * in words and a "Show the whole area" button (so nothing needs a drag), and remove the view on
 * unmount. Boundary: everything Leaflet-specific is behind lib/map/leaflet-adapter.ts.
 */
import { type ReactElement, useCallback, useEffect, useId, useRef } from 'react';
import { type MapScene, type MapView, createMapView } from '../../lib/map/leaflet-adapter';
import { prefersReducedMotion } from '../../lib/map/motion';
import '../../styles/map.css';

export interface MapCanvasProps {
  readonly scene: MapScene;
  /** A map a family can move, or a still picture. */
  readonly interactive: boolean;
  /** What the map shows, read as its name. */
  readonly label: string;
  /** The class that sizes the map's box (the frame's placeholder takes the same size). */
  readonly boxClass: string;
}

export function MapCanvas({ scene, interactive, label, boxClass }: MapCanvasProps): ReactElement {
  const view = useRef<MapView | null>(null);
  const hintId = useId();

  // A ref callback with a cleanup: the map is made when its box is attached and removed with it.
  const attach = useCallback(
    (box: HTMLDivElement) => {
      const created = createMapView(box, { interactive, reducedMotion: prefersReducedMotion() });
      view.current = created;
      return () => {
        created.destroy();
        view.current = null;
      };
    },
    [interactive],
  );

  // Effects run after refs are attached, so the view exists; a new view gets the scene at once.
  useEffect(() => {
    view.current?.show(scene);
  }, [scene, interactive]);

  return (
    <div className="map-canvas">
      <div
        ref={attach}
        className={`map-canvas__box ${boxClass}`}
        role={interactive ? 'group' : 'img'}
        aria-label={label}
        aria-roledescription={interactive ? 'map' : undefined}
        aria-describedby={interactive ? hintId : undefined}
      />
      {interactive ? (
        <div className="map-canvas__tools">
          <p id={hintId} className="map-canvas__hint">
            Zoom with the + and − buttons. Once the map has focus, the arrow keys move it.
          </p>
          <button
            type="button"
            className="button button--quiet"
            onClick={() => view.current?.reset()}
          >
            Show the whole area
          </button>
        </div>
      ) : null}
    </div>
  );
}
