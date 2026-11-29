/**
 * The air map once the grid is here: what the squares are, Google's heatmap switch when the
 * server offers it, the map, its key, its credits and every square's reading in words.
 *
 * Responsibility: build the map's scene from the grid and the switch, and keep the
 * words beside the map in step with what it shows. Boundary: the map loads in its own chunk; the
 * squares' numbers are the server's grid, never recomputed here.
 */
import { type ReactElement, useMemo, useState } from 'react';
import type { AirGrid, Place } from '@hawa-ghadi/core/schemas';
import { cellSizeKm, gridHourWords } from '../../lib/map/grid-view';
import type { MapScene } from '../../lib/map/leaflet-adapter';
import { useMapCapabilities } from '../../lib/map/map-capabilities';
import { AirLegend } from './AirLegend';
import { GridReadings } from './GridReadings';
import { MapAttribution } from './MapAttribution';
import { MapFrame } from './MapFrame';

export interface AirGridMapProps {
  readonly grid: AirGrid;
  readonly home: Place;
}

export function AirGridMap({ grid, home }: AirGridMapProps): ReactElement {
  const offered = useMapCapabilities().heatmap;
  const [heatmapChosen, setHeatmapChosen] = useState(false);
  const heatmap = offered && heatmapChosen;
  const { lat, lon } = home;
  const scene = useMemo<MapScene>(
    () => ({ home: { lat, lon }, cells: grid.cells, stepDeg: grid.stepDeg, heatmap }),
    [lat, lon, grid, heatmap],
  );

  return (
    <>
      <p className="muted">
        Each square is about {cellSizeKm(grid.stepDeg)} km across, coloured by its AQI estimate on
        the CPCB scale for {gridHourWords(grid.hour)}. The dot is your place.
      </p>
      {offered ? (
        <label className="check air-around__switch">
          <input
            type="checkbox"
            checked={heatmapChosen}
            onChange={(event) => setHeatmapChosen(event.target.checked)}
          />
          Show Google’s heatmap instead (its own Universal AQI, not the CPCB scale)
        </label>
      ) : null}
      <MapFrame
        scene={scene}
        interactive
        label={`Air map around ${home.name}`}
        boxClass="air-around__box"
      />
      <AirLegend heatmap={heatmap} />
      <MapAttribution data={grid.attribution} heatmap={heatmap} />
      <GridReadings grid={grid} home={home} />
    </>
  );
}
