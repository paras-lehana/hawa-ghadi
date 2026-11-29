/**
 * The combobox's keyboard rules as pure steps: Down opens and moves on (wrapping), Up moves back
 * (wrapping), Enter chooses only an active suggestion, Escape only closes an open list, and with
 * no suggestions every key stays with the text box.
 */
import { describe, expect, it } from 'vitest';
import { CLOSED_LIST, listStep, optionId } from '../../lib/map/combobox';

const COUNT = 3;
const open = (active: number) => ({ open: true, active });

describe('listStep', () => {
  it.each([
    ['ArrowDown', CLOSED_LIST, { kind: 'move', active: 0 }],
    ['ArrowDown', open(-1), { kind: 'move', active: 0 }],
    ['ArrowDown', open(1), { kind: 'move', active: 2 }],
    ['ArrowDown', open(2), { kind: 'move', active: 0 }],
    ['ArrowUp', open(-1), { kind: 'move', active: 2 }],
    ['ArrowUp', open(0), { kind: 'move', active: 2 }],
    ['ArrowUp', open(2), { kind: 'move', active: 1 }],
    ['ArrowUp', CLOSED_LIST, { kind: 'none' }],
    ['Enter', open(1), { kind: 'choose', index: 1 }],
    ['Enter', open(-1), { kind: 'none' }],
    ['Enter', CLOSED_LIST, { kind: 'none' }],
    ['Escape', open(0), { kind: 'close' }],
    ['Escape', CLOSED_LIST, { kind: 'none' }],
    ['a', open(0), { kind: 'none' }],
  ] as const)('%s on %o', (key, list, step) => {
    expect(listStep(key, list, COUNT)).toEqual(step);
  });

  it('leaves every key to the text box when there are no suggestions', () => {
    expect(listStep('ArrowDown', CLOSED_LIST, 0)).toEqual({ kind: 'none' });
  });
});

describe('optionId', () => {
  it('ties an option to its listbox', () => {
    expect(optionId('place-suggestions', 2)).toBe('place-suggestions-2');
  });
});
