/**
 * "Air around you now": this hour's air in the squares around home, near the top of the Air clock.
 *
 * Responsibility: ask for the grid around the household's place and say in words whether it is
 * loading, missing or failed (with a retry); once it is here, hand it to the map, its key and its
 * readings. Boundary: the grid is the server's (CAMS, rated by core on the CPCB scale); the plan
 * below is computed on its own and never reads it.
 */
import type { ReactElement } from 'react';
import type { Place } from '@hawa-ghadi/core/schemas';
import { type AirGridState, useAirGrid } from '../../lib/map/use-air-grid';
import { LiveRegion } from '../ui/LiveRegion';
import { AirGridMap } from './AirGridMap';
import '../../styles/plan/air-map.css';

export interface AirAroundYouProps {
  readonly home: Place;
}

/** What the status line says in each state; a ready map speaks for itself. */
function statusWords(state: AirGridState): string {
  switch (state.status) {
    case 'loading':
      return 'Loading the air around you…';
    case 'empty':
      return 'There is no air map for this place yet. The plan below does not need one.';
    case 'error':
      return `The air map could not load: ${state.message}`;
    case 'ready':
      return '';
  }
}

export function AirAroundYou({ home }: AirAroundYouProps): ReactElement {
  const state = useAirGrid(home.lat, home.lon);
  return (
    <section className="card air-around" aria-labelledby="air-around-heading">
      <h2 id="air-around-heading">Air around you now</h2>
      <LiveRegion message={statusWords(state)} visible={state.status !== 'ready'} />
      {state.status === 'error' ? (
        <button type="button" className="button" onClick={state.retry}>
          Try the map again
        </button>
      ) : null}
      {state.status === 'ready' ? <AirGridMap grid={state.grid} home={home} /> : null}
    </section>
  );
}
