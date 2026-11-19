/**
 * Offline profile reader, part two: where the family lives and how its home works.
 *
 * Responsibility: read the place (the word before or after a living verb, or a known city, old
 * names included) and the home fields (cooking fuel, window seal, purifier, budget, smoky habits)
 * from one fragment, filing each once with the family's own words as its quote. Boundary: pure;
 * `profile-offline.ts` walks the fragments and owns people and outings.
 */
import { CITIES } from '../domain/air/cities.js';
import { PLACE_ALIASES } from '../domain/air/place-aliases.js';
import {
  FUEL_WORDS,
  HABIT_WORDS,
  NEGATION_WORD,
  PURIFIER_WORD,
  SEAL_WORDS,
} from '../domain/genai/hinglish.js';
import type { ProfileDraft } from '../schemas/api.js';
import type { IndoorHabit } from '../schemas/household.js';
import { MAX_LABEL_CHARS, MAX_LINE_CHARS } from '../schemas/limits.js';
import { foldForMatch } from '../security/normalise.js';
import { budgetIn, lookup, lookupAll } from './readers.js';

type Quote = ProfileDraft['quotes'][number];

/** What the home reader adds to: the quotes so far and the home fields found. */
export interface HomeNotes {
  readonly quotes: Quote[];
  readonly habits: Set<IndoorHabit>;
  readonly home: NonNullable<ProfileDraft['home']>;
}

/** "Dwarka mein rehte", "live in Lucknow", "दिल्ली में रहते": the word before or after the living verb. */
const PLACE_PATTERNS: readonly RegExp[] = [
  /(?<![\p{L}'-])((?:\p{Lu}[\p{L}'-]*\s+){0,2}\p{L}[\p{L}'-]*)\s+(?:[Mm]ein|me|mai)\s+(?:reh|rah)/u,
  /\b(?:live|living|stay|staying|based|residing)(?:\s+(?:in|at|near))?\s+(\p{Lu}[\p{L}'-]*(?:\s+\p{Lu}[\p{L}'-]*){0,2})/u,
  /([ऀ-ॿ]+)\s+(?:में|मे)\s+रह/u,
];
const LEADING_PRONOUN = /^(?:Hum|Ham|Main|We|I|Log)\s+/;
/** Current and old city names as word patterns on folded text, for a description that names a city without a verb. */
const CITY_PATTERNS: readonly (readonly [RegExp, string])[] = [
  ...CITIES.map((city): readonly [RegExp, string] => [
    new RegExp(`\\b${foldForMatch(city.name)}\\b`),
    city.name,
  ]),
  ...Object.entries(PLACE_ALIASES).map(([old, current]): readonly [RegExp, string] => [
    new RegExp(`\\b${old}\\b`),
    current,
  ]),
];

export const capitalise = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);
export const quoteOf = (field: string, value: string, fragment: string): Quote => ({
  field,
  value: value.slice(0, MAX_LABEL_CHARS),
  quote: fragment.slice(0, MAX_LINE_CHARS),
});

export function placeIn(fragment: string): string | undefined {
  for (const pattern of PLACE_PATTERNS) {
    const word = pattern.exec(fragment)?.[1]?.trim();
    if (word !== undefined) return capitalise(word.replace(LEADING_PRONOUN, '').trim());
  }
  return CITY_PATTERNS.find(([pattern]) => pattern.test(foldForMatch(fragment)))?.[1];
}

/** Files a home field once, with the words that gave it; later mentions are ignored. */
function noteHome(
  notes: HomeNotes,
  field: string,
  value: string | undefined,
  fragment: string,
): boolean {
  if (value === undefined || notes.quotes.some((quote) => quote.field === `home.${field}`))
    return false;
  notes.quotes.push(quoteOf(`home.${field}`, value, fragment));
  return true;
}

export function readHome(notes: HomeNotes, fragment: string, folded: string): void {
  const { home } = notes;
  const fuel = lookup(FUEL_WORDS, folded);
  if (fuel !== undefined && noteHome(notes, 'cooking', fuel, fragment)) home.cooking = fuel;
  const seal = lookup(SEAL_WORDS, folded);
  if (seal !== undefined && noteHome(notes, 'windowSeal', seal, fragment)) home.windowSeal = seal;
  if (PURIFIER_WORD.test(folded)) {
    const present = !NEGATION_WORD.test(folded);
    if (noteHome(notes, 'purifier', String(present), fragment)) home.purifier = present;
  }
  const budget = budgetIn(fragment);
  if (budget !== undefined && noteHome(notes, 'budget', budget, fragment)) home.budget = budget;
  const found = lookupAll(HABIT_WORDS, folded);
  if (found.length > 0) {
    found.forEach((habit) => notes.habits.add(habit));
    notes.quotes.push(quoteOf('home.habits', found.join(', '), fragment));
  }
}
