/**
 * Where the family lives: a place search (through the server's geocoder) or "Use my location".
 *
 * Responsibility: search on a button or Enter (never per keystroke), list the matches as buttons,
 * announce what happened, and round a device location to 2 decimals (about 1 km) before it is
 * kept, so an exact address never leaves the phone; a location outside India is refused with
 * the reason. The family always chooses the place: the first search hit is never picked for them.
 * Boundary: the chosen place is the form's; Enter here searches and never submits the household form.
 */
import { type KeyboardEvent, type ReactElement, useEffect, useState } from 'react';
import { isInsideIndia } from '@hawa-ghadi/core/domain';
import type { Place, PlaceResult } from '@hawa-ghadi/core/schemas';
import { searchPlaces } from '../../lib/api';
import { FORM_OUTSIDE_INDIA_MESSAGE, roundCoord } from '../../lib/geo';
import { Icon } from '../ui/Icon';
import { LiveRegion } from '../ui/LiveRegion';
import { Field } from './Field';

/** A location fix up to ten minutes old is fine for a city-scale forecast. */
const LOCATION_MAX_AGE_MS = 600_000;
const LOCATION_TIMEOUT_MS = 10_000;

export interface PlaceFieldProps {
  readonly place: Place | undefined;
  readonly onChoose: (place: Place) => void;
  /** A place the family reader heard ("Dwarka"); searched once when it arrives. */
  readonly suggestedQuery: string;
}

function describe(place: PlaceResult): string {
  return [place.name, place.region, place.countryCode].filter(Boolean).join(', ');
}

/** Searches and reports: the matches, or why there are none, in words for the status line. */
async function runSearch(
  text: string,
  setResults: (results: readonly PlaceResult[]) => void,
  setStatus: (status: string) => void,
): Promise<void> {
  const q = text.trim();
  if (q === '') return;
  setStatus('Searching…');
  const found = await searchPlaces(q);
  setResults(found.ok ? found.value.results : []);
  if (!found.ok) setStatus(found.error.message);
  else if (found.value.results.length === 0) setStatus(`No place found for “${q}”.`);
  else setStatus(`${found.value.results.length} places found. Choose yours.`);
}

export function PlaceField({ place, onChoose, suggestedQuery }: PlaceFieldProps): ReactElement {
  const [query, setQuery] = useState(suggestedQuery);
  const [results, setResults] = useState<readonly PlaceResult[]>([]);
  const [status, setStatus] = useState('');

  useEffect(() => {
    if (suggestedQuery !== '') void runSearch(suggestedQuery, setResults, setStatus);
  }, [suggestedQuery]);

  const search = (text: string): Promise<void> => runSearch(text, setResults, setStatus);

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    void search(query);
  }

  function choose(result: PlaceResult): void {
    onChoose(result);
    setResults([]);
    setStatus(`Place set to ${describe(result)}.`);
  }

  function locate(): void {
    if (!('geolocation' in navigator)) {
      setStatus('This browser cannot share a location. Search for your area instead.');
      return;
    }
    setStatus('Asking for your location…');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const lat = roundCoord(coords.latitude);
        const lon = roundCoord(coords.longitude);
        if (!isInsideIndia(lat, lon)) {
          setStatus(FORM_OUTSIDE_INDIA_MESSAGE);
          return;
        }
        choose({ name: 'My location', region: `${lat}, ${lon}`, countryCode: 'IN', lat, lon });
      },
      () => setStatus('Location was not shared. Search for your area instead.'),
      { maximumAge: LOCATION_MAX_AGE_MS, timeout: LOCATION_TIMEOUT_MS },
    );
  }

  return (
    <section className="form-section" aria-labelledby="place-heading">
      <h2 id="place-heading">Where you live</h2>
      {place === undefined ? null : <p className="notice notice--ok">Place: {describe(place)}</p>}
      <Field id="place" label="Search your area or city" hint="Dwarka, Lucknow, Koramangala">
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
        <button type="button" className="button" onClick={() => void search(query)}>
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
