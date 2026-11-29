/**
 * "Is this your area?": a small still map of the place the family chose, under the place field.
 *
 * Responsibility: centre a quiet map on the chosen place with a dot, say in words what it shows,
 * and credit the basemap. Boundary: the map arrives in its own chunk (MapFrame), so the home page's
 * bundle does not grow; choosing the place stays the form's job.
 */
import { type ReactElement, useMemo } from 'react';
import type { Place } from '@hawa-ghadi/core/schemas';
import type { MapScene } from '../../lib/map/leaflet-adapter';
import { MapAttribution } from './MapAttribution';
import { MapFrame } from './MapFrame';

export interface PlacePreviewProps {
  readonly place: Place;
}

export function PlacePreview({ place }: PlacePreviewProps): ReactElement {
  const { lat, lon } = place;
  const scene = useMemo<MapScene>(
    () => ({ home: { lat, lon }, cells: [], stepDeg: 0, heatmap: false }),
    [lat, lon],
  );
  return (
    <figure className="map-preview">
      <MapFrame
        scene={scene}
        interactive={false}
        label={`Map around ${place.name}. The dot is the place you chose.`}
        boxClass="map-preview__box"
      />
      <figcaption className="map-preview__caption">
        <strong>Is this your area?</strong> If not, search again or use your location.
        <MapAttribution />
      </figcaption>
    </figure>
  );
}
