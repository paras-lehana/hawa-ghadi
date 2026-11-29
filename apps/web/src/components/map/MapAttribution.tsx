/**
 * The credit line under a map: "© OpenStreetMap contributors" for the basemap, the air data's
 * licence line when the map shows air, and Google's credit while its heatmap shows.
 */
import type { ReactElement } from 'react';
import { BASEMAP_CREDIT, HEATMAP_CREDIT } from '../../lib/map/tiles';
import { ExternalLink } from '../ui/ExternalLink';

export interface MapAttributionProps {
  /** The air data's credit, as the server sent it. */
  readonly data?: string | undefined;
  /** Google's heatmap is on the map. */
  readonly heatmap?: boolean | undefined;
}

export function MapAttribution({ data, heatmap = false }: MapAttributionProps): ReactElement {
  return (
    <p className="map-attribution">
      © <ExternalLink href={BASEMAP_CREDIT.href}>{BASEMAP_CREDIT.name}</ExternalLink> contributors
      {data === undefined ? null : ` · ${data}`}
      {heatmap ? ` · ${HEATMAP_CREDIT}` : null}
    </p>
  );
}
