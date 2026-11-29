/** The form state's pure steps: the next free id, an entry's title, and removing a person. */
import { describe, expect, it } from 'vitest';
import {
  emptyForm,
  entryTitle,
  newPerson,
  newRoutine,
  nextId,
  removePerson,
} from '../../components/form/form-state';

describe('form state', () => {
  it.each([
    ['p', [], 'p1'],
    ['p', ['p1', 'p3'], 'p4'],
    ['r', ['r2', 'x9'], 'r3'],
  ] as const)('nextId(%s, %j) is %s', (prefix, taken, expected) => {
    expect(nextId(prefix, taken)).toBe(expected);
  });

  it.each([
    ['', 'Person', 1, 'Person 2'],
    ['', 'person', 0, 'person 1'],
    ['', 'Outing', 2, 'Outing 3'],
    ['Dadi', 'Person', 1, 'Dadi'],
  ] as const)('entryTitle(%j, %s, %i) is %s', (label, noun, index, expected) => {
    expect(entryTitle(label, noun, index)).toBe(expected);
  });

  it('removes a person from the outings they were on', () => {
    const start = emptyForm();
    const dadi = newPerson(start.people);
    const walk = newRoutine([], [dadi], 'walk');
    const form = removePerson(
      { ...start, people: [...start.people, dadi], routines: [walk] },
      dadi.id,
    );
    expect(form.people.map((p) => p.id)).toEqual(['p1']);
    expect(form.routines.map((r) => r.personIds)).toEqual([[]]);
  });
});
