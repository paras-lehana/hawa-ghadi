/**
 * The place combobox's list as pure steps: whether the suggestions are showing, which one is
 * active, and what each key does to them.
 *
 * Responsibility: the keyboard rules of the WAI-ARIA 1.2 combobox with a listbox popup: Down
 * opens the list and moves to the next suggestion, Up to the previous one (both wrap), Enter
 * chooses the active suggestion and Escape closes the list, kept out of React so every rule has a
 * unit test. Boundary: no DOM; the hook applies the step and the field keeps every other key.
 */

/** The list: open or closed, and the active suggestion's index (-1 for none). */
export interface ListState {
  readonly open: boolean;
  readonly active: number;
}

/** What a key does to the list. `none` leaves the key to the text box. */
export type ListStep =
  | { readonly kind: 'move'; readonly active: number }
  | { readonly kind: 'choose'; readonly index: number }
  | { readonly kind: 'close' }
  | { readonly kind: 'none' };

export const CLOSED_LIST: ListState = { open: false, active: -1 };

const NO_STEP: ListStep = { kind: 'none' };

/** Each list key, mapped to its step for a list of `count` (at least one) suggestions. */
const KEY_STEPS: Readonly<Partial<Record<string, (list: ListState, count: number) => ListStep>>> = {
  ArrowDown: ({ open, active }, count) => ({
    kind: 'move',
    active: open && active < count - 1 ? active + 1 : 0,
  }),
  ArrowUp: ({ open, active }, count) =>
    open ? { kind: 'move', active: active > 0 ? active - 1 : count - 1 } : NO_STEP,
  Enter: ({ open, active }) => (open && active >= 0 ? { kind: 'choose', index: active } : NO_STEP),
  Escape: ({ open }) => (open ? { kind: 'close' } : NO_STEP),
};

/**
 * The step a key makes on the list; with no suggestions every key belongs to the text box.
 * @example
 * listStep('ArrowDown', CLOSED_LIST, 5); // { kind: 'move', active: 0 }
 * listStep('Enter', { open: true, active: 2 }, 5); // { kind: 'choose', index: 2 }
 */
export function listStep(key: string, list: ListState, count: number): ListStep {
  const step = KEY_STEPS[key];
  return step === undefined || count === 0 ? NO_STEP : step(list, count);
}

/**
 * The element id of one suggestion, which `aria-activedescendant` points at.
 * @example
 * optionId('place-suggestions', 2); // 'place-suggestions-2'
 */
export function optionId(listId: string, index: number): string {
  return `${listId}-${index}`;
}
