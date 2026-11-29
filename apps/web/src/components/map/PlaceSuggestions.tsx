/**
 * The place box's suggestion list: a WAI-ARIA listbox under the box, and the polite live region
 * that says how many places were found.
 *
 * Responsibility: one option per suggestion with the place's name and where it is, the active one
 * marked for screen readers (aria-selected, which the box points at with aria-activedescendant)
 * and on screen; a press on an option leaves the focus in the box. Boundary: the hook decides what
 * is listed and which option is active.
 */
import type { MouseEvent, ReactElement } from 'react';
import { optionId } from '../../lib/map/combobox';
import type { PlaceSuggest } from '../../lib/map/use-place-suggestions';
import { LiveRegion } from '../ui/LiveRegion';
import '../../styles/map.css';

export interface PlaceSuggestionsProps {
  /** The listbox's id, which the box's aria-controls names. */
  readonly id: string;
  readonly suggest: PlaceSuggest;
}

/** The box owns the keyboard, so pressing an option must not move the focus to it. */
function keepFocusInBox(event: MouseEvent): void {
  event.preventDefault();
}

export function PlaceSuggestions({ id, suggest }: PlaceSuggestionsProps): ReactElement {
  const { suggestions, list } = suggest;
  return (
    <>
      <LiveRegion message={suggest.announcement} />
      <div
        id={id}
        role="listbox"
        aria-label="Suggested places"
        className="place-suggestions"
        hidden={!list.open}
      >
        {suggestions.map((suggestion, index) => (
          <button
            key={suggestion.id}
            id={optionId(id, index)}
            type="button"
            role="option"
            tabIndex={-1}
            aria-selected={index === list.active}
            className="place-suggestions__option"
            onMouseDown={keepFocusInBox}
            onClick={() => suggest.choose(suggestion)}
          >
            {/* The space keeps the two lines apart in the option's spoken name. */}
            <span className="place-suggestions__name">{suggestion.name}</span>{' '}
            <span className="place-suggestions__detail">{suggestion.detail}</span>
          </button>
        ))}
      </div>
    </>
  );
}
