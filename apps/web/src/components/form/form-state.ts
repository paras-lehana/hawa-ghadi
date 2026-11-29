/**
 * The household form's state and the pure steps that change it.
 *
 * Responsibility: the form holds core's own shapes (Person, Routine, Home, Reading), with `NaN`
 * standing for an empty number box and `undefined` for a place not chosen yet, so validation is
 * one `householdSchema` parse and a sample or a share link is already a form state.
 * Boundary: no React and no network; components call these helpers and the form validates.
 */
import { ROUTINE_KIND_DEFAULTS } from '@hawa-ghadi/core/domain';
import type {
  Home,
  Language,
  Person,
  Place,
  Reading,
  Routine,
  RoutineKind,
} from '@hawa-ghadi/core/schemas';

export interface FormState {
  readonly place: Place | undefined;
  readonly people: readonly Person[];
  readonly routines: readonly Routine[];
  readonly home: Home;
  readonly reading?: Reading | undefined;
  readonly language: Language;
}

/** What every form section receives: the whole state and a functional update. */
export interface SectionProps {
  readonly form: FormState;
  readonly update: (change: (form: FormState) => FormState) => void;
}

/** A 10 × 13 ft bedroom (about 12 m²) is common in Indian flats; the family edits it. */
const DEFAULT_BEDROOM_M2 = 12;
/** National Building Code of India 2016, Part 3: 2.75 m is the minimum habitable-room height. */
const DEFAULT_CEILING_M = 2.75;
/** A new outing starts at 7 am, the start of the school and office morning. */
const DEFAULT_START = '07:00';

const DEFAULT_HOME: Home = {
  windowSeal: 'average',
  bedroomM2: DEFAULT_BEDROOM_M2,
  ceilingM: DEFAULT_CEILING_M,
  purifierCadrM3h: 0,
  cooking: 'lpg',
  habits: [],
  budget: 'no-spend',
};

/**
 * The next free id with a prefix: p1, p2… for people and r1, r2… for outings.
 * @example
 * nextId('p', ['p1', 'p3']); // 'p4'
 */
export function nextId(prefix: string, taken: readonly string[]): string {
  const numbers = taken
    .filter((id) => id.startsWith(prefix))
    .map((id) => Number(id.slice(prefix.length)))
    .filter(Number.isFinite);
  return `${prefix}${Math.max(0, ...numbers) + 1}`;
}

/**
 * What a person or an outing is called: its label, or the noun and its place in the list while
 * the label is empty.
 * @example
 * entryTitle('', 'Person', 1); // 'Person 2'
 * entryTitle('Dadi', 'Person', 1); // 'Dadi'
 */
export function entryTitle(label: string, noun: string, index: number): string {
  return label === '' ? `${noun} ${index + 1}` : label;
}

/**
 * A new, unnamed adult.
 * @example
 * newPerson([]); // { id: 'p1', label: '', ageBand: '16-60', conditions: [] }
 */
export function newPerson(people: readonly Person[]): Person {
  return {
    id: nextId(
      'p',
      people.map((p) => p.id),
    ),
    label: '',
    ageBand: '16-60',
    conditions: [],
  };
}

/**
 * A new outing of a kind, with core's default duration and mode for that kind, for the first person.
 * @example
 * newRoutine([], [person], 'walk'); // { id: 'r1', kind: 'walk', mode: 'on-foot', … }
 */
export function newRoutine(
  routines: readonly Routine[],
  people: readonly Person[],
  kind: RoutineKind,
): Routine {
  const defaults = ROUTINE_KIND_DEFAULTS[kind];
  const first = people[0];
  return {
    id: nextId(
      'r',
      routines.map((r) => r.id),
    ),
    kind,
    label: '',
    personIds: first === undefined ? [] : [first.id],
    start: DEFAULT_START,
    durationMin: defaults.durationMin,
    timing: { kind: 'fixed' },
    mode: defaults.mode,
    distanceKm: 0,
    modeCanChange: true,
  };
}

/**
 * The form a first visit opens with: one unnamed adult, no outings, a typical home.
 * @example
 * emptyForm().people.length; // 1
 */
export function emptyForm(): FormState {
  return {
    place: undefined,
    people: [newPerson([])],
    routines: [],
    home: DEFAULT_HOME,
    reading: undefined,
    language: 'en',
  };
}

/**
 * Replaces one item of a list with a changed copy.
 * @example
 * replaceAt(people, 0, { label: 'Dadi' });
 */
export function replaceAt<T>(list: readonly T[], index: number, patch: Partial<T>): T[] {
  return list.map((item, i) => (i === index ? { ...item, ...patch } : item));
}

/**
 * Removes a person and takes them off every outing they were on.
 * @example
 * removePerson(state, 'p2').people.some((p) => p.id === 'p2'); // false
 */
export function removePerson(state: FormState, personId: string): FormState {
  return {
    ...state,
    people: state.people.filter((p) => p.id !== personId),
    routines: state.routines.map((r) => ({
      ...r,
      personIds: r.personIds.filter((id) => id !== personId),
    })),
  };
}
