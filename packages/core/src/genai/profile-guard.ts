/**
 * Profile guard: nothing the model read about a family survives without the family's own words.
 *
 * Responsibility: keep a field of the model's draft only when its quote is found in the text
 * (case, punctuation and Unicode forms ignored), re-read every number and time from the quote
 * with code, let the Hinglish table decide conditions, fuels and habits, and list what the text
 * did not say so the form can ask. Boundary: pure; the draft still applies only when the user
 * presses Apply. Quote fields are named `place`, `person:<label>`, `routine:<label>`,
 * `home.cooking`, `home.windowSeal`, `home.purifier`, `home.budget` and `home.habits`.
 */
import { ROUTINE_KIND_DEFAULTS } from '../domain/exposure/routine-kinds.js';
import {
  CONDITION_WORDS,
  FLEXIBLE_WORDS,
  FUEL_WORDS,
  HABIT_WORDS,
  MODE_WORDS,
  NEGATION_WORD,
  PURIFIER_WORD,
  SEAL_WORDS,
} from '../domain/genai/hinglish.js';
import { clipText } from '../format.js';
import { withoutUndefined } from '../objects.js';
import type { HomeDraft, ProfileDraft, ProfileQuote } from '../schemas/api.js';
import { MINUTES_PER_DAY, minutesOfDay } from '../schemas/common.js';
import { MAX_LINE_CHARS, MIN_DURATION_MIN } from '../schemas/limits.js';
import { foldForMatch } from '../security/normalise.js';
import {
  ageBandIn,
  budgetIn,
  clockTimesIn,
  distanceIn,
  durationIn,
  gaps,
  lookup,
  lookupAll,
  quoteKey,
} from './readers.js';

type PersonDraft = ProfileDraft['people'][number];
type RoutineDraft = ProfileDraft['routines'][number];

/** A one-character quote is found in any text, so it proves nothing. */
const MIN_QUOTE_CHARS = 2;
const MAX_MISSING = 8;

/** The quotes the text really contains. */
function groundedQuotes(draft: ProfileDraft, text: string): ProfileQuote[] {
  const textKey = quoteKey(text);
  return draft.quotes.filter((quote) => {
    const key = quoteKey(quote.quote);
    return key.length >= MIN_QUOTE_CHARS && textKey.includes(key);
  });
}

/** Grounded quotes filed under one field name (`person:Dadi` and `person Dadi` are the same). */
function evidenceFor(quotes: readonly ProfileQuote[], field: string): ProfileQuote[] {
  const key = quoteKey(field);
  return quotes.filter((quote) => quoteKey(quote.field) === key);
}

const phraseOf = (quotes: readonly ProfileQuote[]): string =>
  quotes.map((quote) => quote.quote).join(' ');

function keepPlace(
  draft: ProfileDraft,
  quotes: readonly ProfileQuote[],
  text: string,
): { place?: string; used: ProfileQuote[] } {
  const used = evidenceFor(quotes, 'place');
  const word = quoteKey((draft.placeQuery ?? '').split(',')[0] ?? '');
  // The place must be the family's own word, not one the model supplied from its own knowledge.
  const found = used.length > 0 && word !== '' && quoteKey(text).includes(word);
  return found && draft.placeQuery !== undefined ? { place: draft.placeQuery, used } : { used: [] };
}

function keepPeople(
  people: readonly PersonDraft[],
  quotes: readonly ProfileQuote[],
): { people: PersonDraft[]; used: ProfileQuote[] } {
  const kept: PersonDraft[] = [];
  const used: ProfileQuote[] = [];
  for (const person of people) {
    const own = evidenceFor(quotes, `person:${person.label}`);
    if (own.length === 0) continue;
    const phrase = phraseOf(own);
    // The age and the conditions are read from the family's words, never from the model's guess.
    kept.push({
      label: person.label,
      ageBand: ageBandIn(phrase) ?? person.ageBand,
      conditions: lookupAll(CONDITION_WORDS, foldForMatch(phrase)),
    });
    used.push(...own);
  }
  return { people: kept, used };
}

interface KeptRoutines {
  readonly routines: RoutineDraft[];
  readonly used: ProfileQuote[];
  readonly missing: string[];
}

function keepRoutines(
  draft: ProfileDraft,
  quotes: readonly ProfileQuote[],
  text: string,
  personKeys: ReadonlySet<string>,
): KeptRoutines {
  const kept: KeptRoutines = { routines: [], used: [], missing: [] };
  for (const routine of draft.routines) {
    const own = evidenceFor(quotes, `routine:${routine.label}`);
    if (own.length === 0) continue;
    const phrase = phraseOf(own);
    const written = clockTimesIn(phrase);
    const start = written.includes(routine.start)
      ? routine.start
      : (written[0] ?? clockTimesIn(text).find((time) => time === routine.start));
    const profile = ROUTINE_KIND_DEFAULTS[routine.kind];
    const durationMin = Math.min(
      durationIn(phrase) ?? profile.durationMin,
      MINUTES_PER_DAY - minutesOfDay(start ?? '00:00'),
    );
    if (start === undefined || durationMin < MIN_DURATION_MIN) {
      kept.missing.push(gaps.start(routine.label));
      continue;
    }
    const distanceKm = profile.trip ? distanceIn(phrase) : 0;
    if (distanceKm === undefined) kept.missing.push(gaps.distance(routine.label));
    kept.routines.push({
      kind: routine.kind,
      label: routine.label,
      peopleLabels: routine.peopleLabels.filter((label) => personKeys.has(quoteKey(label))),
      start,
      durationMin,
      mode: profile.trip ? (lookup(MODE_WORDS, foldForMatch(phrase)) ?? routine.mode) : 'on-foot',
      distanceKm: distanceKm ?? 0,
      flexible: FLEXIBLE_WORDS.test(foldForMatch(phrase)),
    });
    kept.used.push(...own);
  }
  return kept;
}

function keepHome(
  home: ProfileDraft['home'],
  quotes: readonly ProfileQuote[],
): { home?: HomeDraft; used: ProfileQuote[] } {
  const field = (name: string): { quote: ProfileQuote; folded: string } | undefined => {
    const quote = evidenceFor(quotes, `home.${name}`)[0];
    return quote === undefined ? undefined : { quote, folded: foldForMatch(quote.quote) };
  };
  const cooking = field('cooking');
  const seal = field('windowSeal');
  const purifier = field('purifier');
  const budget = field('budget');
  const habitQuotes = evidenceFor(quotes, 'home.habits');
  const habits = lookupAll(HABIT_WORDS, foldForMatch(phraseOf(habitQuotes)));
  const mentionsPurifier = purifier !== undefined && PURIFIER_WORD.test(purifier.folded);
  const kept = withoutUndefined({
    cooking: cooking && (lookup(FUEL_WORDS, cooking.folded) ?? home?.cooking),
    windowSeal: seal && (lookup(SEAL_WORDS, seal.folded) ?? home?.windowSeal),
    purifier: mentionsPurifier ? !NEGATION_WORD.test(purifier.folded) : undefined,
    budget: budget && (budgetIn(budget.quote.quote) ?? home?.budget),
    habits: habits.length > 0 ? habits : undefined,
  });
  const used = [cooking, seal, mentionsPurifier ? purifier : undefined, budget].flatMap((entry) =>
    entry === undefined ? [] : [entry.quote],
  );
  return Object.keys(kept).length === 0
    ? { used: [] }
    : { home: kept, used: [...used, ...habitQuotes] };
}

/** What the text did not say, as questions for the form; the model's own gaps follow. */
function gapsOf(
  kept: { place: boolean; people: number; routines: number },
  found: readonly string[],
  asked: readonly string[],
): string[] {
  const lines = [
    ...(kept.place ? [] : ['Where you live (city or area)']),
    ...(kept.people > 0 ? [] : ['Who is in the family (age, and any lung or heart condition)']),
    ...(kept.routines > 0 ? [] : ['Daily outings (school, work, walks) with start times']),
    ...found,
    ...asked,
  ];
  return [...new Set(lines.map((line) => clipText(line, MAX_LINE_CHARS)))].slice(0, MAX_MISSING);
}

/**
 * Filters a model's profile draft down to what the text supports and re-reads its numbers.
 * @example
 * const text = 'Dadi ko asthma hai. Beta 8 saal ka, school bus 7:15 pe.';
 * guardProfileDraft({ people: [{ label: 'Dadi', ageBand: '61-plus', conditions: [] }], routines: [], quotes: [], missing: [] }, text).people; // []
 */
export function guardProfileDraft(draft: ProfileDraft, text: string): ProfileDraft {
  const quotes = groundedQuotes(draft, text);
  const place = keepPlace(draft, quotes, text);
  const people = keepPeople(draft.people, quotes);
  const routines = keepRoutines(
    draft,
    quotes,
    text,
    new Set(people.people.map((person) => quoteKey(person.label))),
  );
  const home = keepHome(draft.home, quotes);
  const used = new Set([...place.used, ...people.used, ...routines.used, ...home.used]);
  const missing = gapsOf(
    {
      place: place.place !== undefined,
      people: people.people.length,
      routines: routines.routines.length,
    },
    routines.missing,
    draft.missing,
  );
  return {
    ...withoutUndefined({ placeQuery: place.place, home: home.home }),
    people: people.people,
    routines: routines.routines,
    quotes: quotes.filter((quote) => used.has(quote)),
    missing,
  };
}
