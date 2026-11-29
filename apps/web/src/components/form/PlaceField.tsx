/**
 * Where the family lives: a place search (through the server's geocoder) or "Use my location".
 *
 * Responsibility: list the matches as buttons and announce what happened; round a device location
 * to 2 decimals (about 1 km) before it is kept, so an exact address never leaves the phone, and
 * refuse one outside India with the reason. The family always chooses: the first match is never
 * picked for them. Boundary: the chosen place is the form's; Enter here searches and never
 * submits the household form.
 */
import { isInsideIndia } from '@hawa-ghadi/core/domain';
import type { Place, PlaceResult } from '@hawa-ghadi/core/schemas';
import { type KeyboardEvent, type ReactElement, useEffect, useState } from 'react';
import { FORM_OUTSIDE_INDIA_MESSAGE, roundCoord } from '../../lib/geo';
import { ELEMENT_IDS } from '../ui/element-ids';
import { Icon } from '../ui/Icon';
import { LiveRegion } from '../ui/LiveRegion';
import { Field } from './Field';
import { usePlaceSearch } from './use-place-search';

/** A location fix up to ten minutes old is fine for a city-scale forecast. */
const LOCATION_MAX_AGE_MS = 600_000;
const LOCATION_TIMEOUT_MS = 10_000;

export interface PlaceFieldProps {
  readonly place: Place | undefined;
  readonly onChoose: (place: Place) => void;
  /** A place the family reader heard ("Dwarka"), searched when the field opens. */
  readonly suggestedQuery: string;
}

function describe(place: PlaceResult): string {
  return [place.name, place.region, place.countryCode].filter(Boolean).join(', ');
}

export function PlaceField({ place, onChoose, suggestedQuery }: PlaceFieldProps): ReactElement {
  const [query, setQuery] = useState(suggestedQuery);
  const { results, status, search, announce, clear } = usePlaceSearch();

  // Runs once per suggestion: the form remounts this field (a new key) when the reader hears a
  // new place, which also resets the box, the matches and the status line.
  useEffect(() => {
    search(suggestedQuery);
  }, [search, suggestedQuery]);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    search(query);
  }

  function choose(result: PlaceResult): void {
    onChoose(result);
    clear(`Place set to ${describe(result)}.`);
  }

  function locate(): void {
    if (!('geolocation' in navigator)) {
      announce('This browser cannot share a location. Search for your area instead.');
      return;
    }
    announce('Asking for your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lat = roundCoord(coords.latitude);
        const lon = roundCoord(coords.longitude);
        if (!isInsideIndia(lat, lon)) {
          announce(FORM_OUTSIDE_INDIA_MESSAGE);
          return;
        }
        choose({ name: 'My location', region: `${lat}, ${lon}`, countryCode: 'IN', lat, lon });
      },
      () => announce('Location was not shared. Search for your area instead.'),
      { maximumAge: LOCATION_MAX_AGE_MS, timeout: LOCATION_TIMEOUT_MS },
    );
  }

  return (
    <section className="form-section" aria-labelledby="place-heading">
      <h2 id="place-heading">Where you live</h2>
      {place === undefined ? null : <p className="notice notice--ok">Place: {describe(place)}</p>}
      <Field
        id={ELEMENT_IDS.placeInput}
        label="Search your area or city"
        hint="Dwarka, Lucknow, Koramangala"
      >
        {(control) => (
          <input
            {...control}
            type="search"
            autoComplete="address-level2"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
          />
        )}
      </Field>
      <div className="actions">
        <button type="button" className="button" onClick={() => search(query)}>
          <Icon name="search" /> Search
        </button>
        <button type="button" className="button" onClick={locate}>
          <Icon name="pin" /> Use my location
        </button>
      </div>
      <LiveRegion message={status} visible />
      {results.length === 0 ? null : (
        <ul className="plain-list place-results" role="list" aria-label="Places found">
          {results.map((result) => (
            <li key={`${result.lat},${result.lon}`}>
              <button type="button" className="button" onClick={() => choose(result)}>
                {describe(result)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
