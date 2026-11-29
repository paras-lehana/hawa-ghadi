/**
 * Google place suggestions for the place box: asked for as the family types, chosen with the keys
 * or a tap, and turned into a place by one details call.
 *
 * Responsibility: wait for a pause in typing and at least two characters; ask only when the
 * server's health check says Google places are on; tie one search's calls together with one
 * session token, which Google bills as one session; show only the answer for the text still in
 * the box (`useLatestRequest` drops older ones); and step down to the basic search for the rest of
 * the visit when a call answers 503. Boundary: the field decides what a chosen place does, and its
 * basic search stays its own.
 */
import { useEffect, useRef, useState } from 'react';
import { HTTP_STATUS_BY_CODE } from '@hawa-ghadi/core';
import type { PlaceResult, PlaceSuggestion, PlaceSuggestions } from '@hawa-ghadi/core/schemas';
import { type ApiResult, fetchPlaceDetails, fetchPlaceSuggestions } from '../api';
import { countWords } from '../plan/numbers';
import { useLatestRequest } from '../plan/use-latest-request';
import { CLOSED_LIST, type ListState, listStep, optionId } from './combobox';
import { fetchMapCapabilitiesOnce, placesWentBasic } from './map-capabilities';

/** A fast typist's keys come under 200 ms apart; a longer pause means "show me". */
const TYPING_PAUSE_MS = 250;
/** One letter matches half of India; two narrow it enough to be worth a call. */
const MIN_SUGGEST_CHARS = 2;

export interface PlaceSuggestOptions {
  /** The listbox's id; every option's id starts with it. */
  readonly listId: string;
  /** Receives the place a chosen suggestion resolves to. */
  readonly onPlace: (place: PlaceResult) => void;
  /** Puts words on the field's status line. */
  readonly onStatus: (status: string) => void;
}

export interface PlaceSuggest {
  readonly suggestions: readonly PlaceSuggestion[];
  readonly list: ListState;
  /** The active option's id, for aria-activedescendant. */
  readonly activeId: string | undefined;
  /** What the polite live region says: how many places were found. */
  readonly announcement: string;
  /** Takes the box's text after every change. */
  readonly type: (text: string) => void;
  /** Applies a key to the list; true when the key was the list's. */
  readonly press: (key: string) => boolean;
  readonly choose: (suggestion: PlaceSuggestion) => void;
  readonly close: () => void;
}

/** True when the server says its Google suggestions are switched off. */
function switchedOff(found: ApiResult<unknown>): boolean {
  return !found.ok && found.error.status === HTTP_STATUS_BY_CODE.UNAVAILABLE;
}

function foundWords(q: string, count: number): string {
  return count === 0
    ? `No suggestions for “${q}”. Press Enter to search.`
    : `${countWords(count, 'place', 'places')} found. Use the up and down arrow keys to choose one.`;
}

/**
 * Suggestion state and actions for one place box.
 * @example
 * const suggest = usePlaceSuggestions({ listId: 'place-suggestions', onPlace, onStatus });
 * suggest.type('Dwar'); // after a pause, Google's suggestions for "Dwar"
 */
export function usePlaceSuggestions(options: PlaceSuggestOptions): PlaceSuggest {
  const { listId, onPlace, onStatus } = options;
  const run = useLatestRequest();
  const [suggestions, setSuggestions] = useState<readonly PlaceSuggestion[]>([]);
  const [list, setList] = useState<ListState>(CLOSED_LIST);
  const [announcement, setAnnouncement] = useState('');
  // A search's token lives from its first call until its details call ends the session.
  const session = useRef<string | undefined>(undefined);
  // The text the list is for; an answer for anything else (older text, a closed list) is dropped.
  const wanted = useRef<string | undefined>(undefined);
  const pause = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(pause.current), []);

  function close(): void {
    window.clearTimeout(pause.current);
    wanted.current = undefined;
    setList(CLOSED_LIST);
  }

  function show(q: string, found: ApiResult<PlaceSuggestions> | undefined): void {
    if (found === undefined || wanted.current !== q) return;
    if (!found.ok) {
      if (switchedOff(found)) placesWentBasic();
      close();
      return;
    }
    const { suggestions: next } = found.value;
    setSuggestions(next);
    setList({ open: next.length > 0, active: -1 });
    setAnnouncement(foundWords(q, next.length));
  }

  function ask(q: string): void {
    run(
      async (signal) => {
        const { places } = await fetchMapCapabilitiesOnce();
        if (places !== 'google') return undefined;
        session.current ??= crypto.randomUUID();
        return fetchPlaceSuggestions(q, session.current, signal);
      },
      (found) => show(q, found),
    );
  }

  function type(text: string): void {
    window.clearTimeout(pause.current);
    const q = text.trim();
    if (q.length < MIN_SUGGEST_CHARS) {
      close();
      return;
    }
    // The last suggestions stay up while the family types; no option is active until new ones come.
    wanted.current = q;
    setList((current) => ({ ...current, active: -1 }));
    pause.current = window.setTimeout(() => ask(q), TYPING_PAUSE_MS);
  }

  function choose(suggestion: PlaceSuggestion): void {
    close();
    const token = session.current ?? crypto.randomUUID();
    session.current = undefined;
    onStatus(`Getting ${suggestion.name}…`);
    run(
      (signal) => fetchPlaceDetails(suggestion.id, token, signal),
      (found) => {
        if (found.ok) {
          onPlace(found.value.place);
          return;
        }
        if (switchedOff(found)) placesWentBasic();
        onStatus(found.error.message);
      },
    );
  }

  function press(key: string): boolean {
    const step = listStep(key, list, suggestions.length);
    if (step.kind === 'move') setList({ open: true, active: step.active });
    if (step.kind === 'close') close();
    const chosen = step.kind === 'choose' ? suggestions[step.index] : undefined;
    if (chosen !== undefined) choose(chosen);
    return step.kind !== 'none';
  }

  const activeId = list.open && list.active >= 0 ? optionId(listId, list.active) : undefined;
  return { suggestions, list, activeId, announcement, type, press, choose, close };
}
