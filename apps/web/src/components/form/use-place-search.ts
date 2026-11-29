/**
 * The place field's search through the server's geocoder: the matches, and a status line that
 * says in words what happened. A search runs only when asked (a button, Enter or a suggestion),
 * never per keystroke.
 */
import { useCallback, useState } from 'react';
import type { PlaceResult, PlaceResults } from '@hawa-ghadi/core/schemas';
import { type ApiResult, searchPlaces } from '../../lib/api';

export interface PlaceSearch {
  /** The matches of the last search, until a place is chosen. */
  readonly results: readonly PlaceResult[];
  /** What happened, for the status line under the buttons. */
  readonly status: string;
  /** Searches for the text (blank text is ignored) and reports what it found. */
  readonly search: (text: string) => void;
  /** Puts words on the status line and keeps the matches. */
  readonly announce: (status: string) => void;
  /** Closes the matches with a last word on the status line. */
  readonly clear: (status: string) => void;
}

/** The status line once a search for `q` has answered. */
function searchStatus(q: string, found: ApiResult<PlaceResults>): string {
  if (!found.ok) return found.error.message;
  const count = found.value.results.length;
  return count === 0 ? `No place found for “${q}”.` : `${count} places found. Choose yours.`;
}

/**
 * Search state for the place field; `search` keeps its identity, so an effect can depend on it.
 * @example
 * const { results, status, search } = usePlaceSearch();
 * search('Lucknow');
 */
export function usePlaceSearch(): PlaceSearch {
  const [results, setResults] = useState<readonly PlaceResult[]>([]);
  const [status, setStatus] = useState('');

  const search = useCallback((text: string): void => {
    const q = text.trim();
    if (q === '') return;
    setStatus('Searching…');
    void searchPlaces(q).then((found) => {
      setResults(found.ok ? found.value.results : []);
      setStatus(searchStatus(q, found));
    });
  }, []);

  function clear(closing: string): void {
    setResults([]);
    setStatus(closing);
  }

  return { results, status, search, announce: setStatus, clear };
}
