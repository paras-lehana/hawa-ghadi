/**
 * Where the family lives: Google place suggestions while typing (when the server has them), the
 * basic search through the server's geocoder, or "Use my location" (rounded to about 1 km).
 *
 * Responsibility: the box as a WAI-ARIA combobox over the suggestions, the basic search on a
 * button or Enter with its matches listed as buttons, every outcome in words on the status line,
 * and a small map of the chosen place. The family always chooses: no match is picked for them.
 * Boundary: the chosen place is the form's; Enter here searches and never submits the form.
 */
import type { Place, PlaceResult } from '@hawa-ghadi/core/schemas';
import { type KeyboardEvent, type ReactElement, useEffect, useState } from 'react';
import { locateDevice } from '../../lib/map/device-location';
import { usePlaceSuggestions } from '../../lib/map/use-place-suggestions';
import { PlacePreview } from '../map/PlacePreview';
import { PlaceSuggestions } from '../map/PlaceSuggestions';
import { ELEMENT_IDS } from '../ui/element-ids';
import { Icon } from '../ui/Icon';
import { LiveRegion } from '../ui/LiveRegion';
import { Field } from './Field';
import { usePlaceSearch } from './use-place-search';

/** The suggestion listbox's id, which the box's aria-controls names. */
const SUGGESTIONS_ID = 'place-suggestions';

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

  // The box then names the chosen place, not the letters typed to find it.
  function choose(result: PlaceResult): void {
    onChoose(result);
    setQuery(result.name);
    clear(`Place set to ${describe(result)}.`);
  }

  const suggest = usePlaceSuggestions({
    listId: SUGGESTIONS_ID,
    onPlace: choose,
    onStatus: announce,
  });

  function searchNow(): void {
    suggest.close();
    search(query);
  }

  // The list's keys first (arrows, Enter on a suggestion, Escape); a plain Enter runs the search.
  function onKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    const listKey = suggest.press(event.key);
    if (listKey || event.key === 'Enter') event.preventDefault();
    if (!listKey && event.key === 'Enter') searchNow();
  }

  return (
    <section className="form-section" aria-labelledby="place-heading">
      <h2 id="place-heading">Where you live</h2>
      {place === undefined ? null : <p className="notice notice--ok">Place: {describe(place)}</p>}
      <div className="place-combobox">
        <Field
          id={ELEMENT_IDS.placeInput}
          label="Search your area or city"
          hint="Dwarka, Lucknow, Koramangala"
        >
          {(control) => (
            <input
              {...control}
              type="search"
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggest.list.open}
              aria-controls={SUGGESTIONS_ID}
              aria-activedescendant={suggest.activeId}
              autoComplete="address-level2"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                suggest.type(event.target.value);
              }}
              onKeyDown={onKeyDown}
              onBlur={suggest.close}
            />
          )}
        </Field>
        <PlaceSuggestions id={SUGGESTIONS_ID} suggest={suggest} />
      </div>
      <div className="actions">
        <button type="button" className="button" onClick={searchNow}>
          <Icon name="search" /> Search
        </button>
        <button
          type="button"
          className="button"
          onClick={() => locateDevice({ onPlace: choose, onStatus: announce })}
        >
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
      {place === undefined ? null : <PlacePreview place={place} />}
    </section>
  );
}
