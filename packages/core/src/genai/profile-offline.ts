/**
 * Offline profile reader: the labelled deterministic twin of "Read with Gemini".
 *
 * Responsibility: read a family description in English, Hindi or Hinglish with the rules and the
 * Hinglish table alone (kinship words, ages, conditions, outings, travel words, times, fuels,
 * habits, budget), and quote the words behind every field exactly as the model path must, so the
 * same guard checks both. A routine without a stated time is left out and asked about, not guessed.
 * Boundary: pure; the form shows the draft and applies it only when the user presses Apply.
 */
import { ROUTINE_KIND_DEFAULTS } from '../domain/exposure/routine-kinds.js';
import {
  CONDITION_WORDS,
  FLEXIBLE_WORDS,
  KIN_WORDS,
  MODE_WORDS,
  ROUTINE_WORDS,
} from '../domain/genai/hinglish.js';
import { withoutUndefined } from '../objects.js';
import type { ProfileDraft } from '../schemas/api.js';
import type { AgeBand, Condition, IndoorHabit, RoutineKind } from '../schemas/household.js';
import { MAX_PEOPLE, MAX_ROUTINES, MAX_ROUTINE_PEOPLE } from '../schemas/limits.js';
import { foldForMatch } from '../security/normalise.js';
import {
  ageBandIn,
  clockTimesIn,
  distanceIn,
  durationIn,
  fragmentsOf,
  gaps,
  lookup,
  lookupAll,
} from './readers.js';
import { capitalise, placeIn, quoteOf, readHome } from './profile-offline-home.js';

type Quote = ProfileDraft['quotes'][number];
type HomeDraft = NonNullable<ProfileDraft['home']>;

const KIN_GLOBAL = KIN_WORDS.map((entry) => ({
  ...entry,
  scan: new RegExp(entry.pattern.source, 'g'),
}));
/** The age the form asks about: a child named without one is read as school age. */
const CHILD_DEFAULT: AgeBand = '6-10';
const MAX_QUOTES = 40;
const MAX_ASKED = 8;

interface PersonNote {
  readonly label: string;
  readonly ageBand: AgeBand;
  readonly conditions: Set<Condition>;
  readonly quotes: Quote[];
  readonly askAge: boolean;
}

interface Notes {
  readonly people: Map<string, PersonNote>;
  readonly routines: ProfileDraft['routines'];
  readonly quotes: Quote[];
  readonly asked: string[];
  readonly habits: Set<IndoorHabit>;
  readonly home: HomeDraft;
  place: string | undefined;
}

/** A fragment that only adds a time, a distance or "flexible" to the outing before it belongs to that outing, and to its quote. */
function continuesOuting(previous: string, next: string): boolean {
  const [before, after] = [foldForMatch(previous), foldForMatch(next)];
  const adds =
    (clockTimesIn(previous).length === 0 && clockTimesIn(next).length > 0) ||
    FLEXIBLE_WORDS.test(after) ||
    (distanceIn(previous) === undefined && distanceIn(next) !== undefined);
  const names =
    lookup(ROUTINE_WORDS, after) !== undefined ||
    KIN_WORDS.some((entry) => entry.pattern.test(after));
  return adds && !names && lookup(ROUTINE_WORDS, before) !== undefined;
}

function addPerson(
  notes: Notes,
  label: string,
  ageBand: AgeBand,
  fragment: string,
  askAge: boolean,
): string {
  const known = notes.people.get(label);
  const note = known ?? { label, ageBand, conditions: new Set<Condition>(), quotes: [], askAge };
  note.quotes.push(quoteOf(`person:${label}`, ageBand, fragment));
  notes.people.set(label, note);
  return label;
}

/** The people a fragment names, by kinship word; an age in the same fragment sets their band. */
function readPeople(notes: Notes, fragment: string, folded: string): string[] {
  const age = ageBandIn(fragment);
  return KIN_GLOBAL.flatMap((entry) =>
    [...folded.matchAll(entry.scan)].map((match) =>
      addPerson(
        notes,
        entry.label ?? capitalise(match[0]),
        age ?? entry.ageBand,
        fragment,
        age === undefined && entry.ageBand === CHILD_DEFAULT,
      ),
    ),
  );
}

function readRoutine(
  notes: Notes,
  fragment: string,
  folded: string,
  kind: RoutineKind,
  subjects: string[],
): void {
  const profile = ROUTINE_KIND_DEFAULTS[kind];
  const base = capitalise(kind.replace('-', ' '));
  const label = notes.routines.some((routine) => routine.label === base)
    ? `${base} ${notes.routines.length + 1}`
    : base;
  const start = clockTimesIn(fragment)[0];
  const distanceKm = profile.trip ? distanceIn(fragment) : 0;
  const mode = profile.trip ? lookup(MODE_WORDS, folded) : 'on-foot';
  if (start === undefined) notes.asked.push(gaps.start(label));
  if (distanceKm === undefined) notes.asked.push(gaps.distance(label));
  if (mode === undefined) notes.asked.push(gaps.mode(label));
  if (start === undefined) return;
  notes.routines.push({
    kind,
    label,
    peopleLabels: subjects,
    start,
    durationMin: durationIn(fragment) ?? profile.durationMin,
    mode: mode ?? profile.mode,
    distanceKm: distanceKm ?? 0,
    flexible: FLEXIBLE_WORDS.test(folded),
  });
  notes.quotes.push(quoteOf(`routine:${label}`, kind, fragment));
}

/**
 * Reads a description with rules and the Hinglish table only.
 * @example
 * readProfileOffline('Hum Lucknow mein rehte hain. Dadi ko asthma hai.').people[0]?.label; // 'Dadi'
 */
export function readProfileOffline(text: string): ProfileDraft {
  const notes: Notes = {
    people: new Map(),
    routines: [],
    quotes: [],
    asked: [],
    habits: new Set(),
    home: {},
    place: undefined,
  };
  let carried: string[] = [];
  for (const fragment of fragmentsOf(text, continuesOuting)) {
    const folded = foldForMatch(fragment);
    const named = readPeople(notes, fragment, folded);
    const kind = lookup(ROUTINE_WORDS, folded);
    // A condition or an outing with no name in its fragment speaks about the last person named.
    const fallback =
      carried.length > 0 || kind === undefined
        ? carried
        : [addPerson(notes, 'Me', '16-60', fragment, false)];
    const subjects = named.length > 0 ? named : fallback;
    for (const condition of lookupAll(CONDITION_WORDS, folded)) {
      subjects.forEach((label) => notes.people.get(label)?.conditions.add(condition));
    }
    if (kind !== undefined) readRoutine(notes, fragment, folded, kind, subjects);
    if (named.length > 0) carried = named;
    const place = notes.place ?? placeIn(fragment);
    if (notes.place === undefined && place !== undefined)
      notes.quotes.push(quoteOf('place', place, fragment));
    notes.place = place;
    readHome(notes, fragment, folded);
  }
  const people = [...notes.people.values()];
  for (const person of people) {
    notes.quotes.push(...person.quotes);
    if (person.askAge) notes.asked.push(gaps.age(person.label));
  }
  if (notes.habits.size > 0) notes.home.habits = [...notes.habits];
  return {
    ...withoutUndefined({
      placeQuery: notes.place,
      home: Object.keys(notes.home).length > 0 ? notes.home : undefined,
    }),
    people: people.slice(0, MAX_PEOPLE).map((person) => ({
      label: person.label,
      ageBand: person.ageBand,
      conditions: [...person.conditions],
    })),
    routines: notes.routines.slice(0, MAX_ROUTINES).map((routine) => ({
      ...routine,
      peopleLabels: routine.peopleLabels.slice(0, MAX_ROUTINE_PEOPLE),
    })),
    quotes: notes.quotes.slice(0, MAX_QUOTES),
    missing: [...new Set(notes.asked)].slice(0, MAX_ASKED),
  };
}
