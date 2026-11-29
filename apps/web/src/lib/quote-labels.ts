/**
 * The readable label of one quoted field on the review card.
 *
 * Responsibility: turn core's quote field names (`place`, `person:<label>`, `routine:<label>` and
 * `home.<field>`, as packages/core/src/genai/profile-guard.ts files them) and the value read into
 * the words the form uses: "Dadi, age 61+", "Dadi walk, 18:00", "Cooking fuel, LPG cylinder".
 * Boundary: labels only; a value outside the closed lists is shown as written, and the family's
 * own quoted words never pass through here.
 */
import { type HomeDraft, type ProfileQuote, ROUTINE_KINDS } from '@hawa-ghadi/core/schemas';
import {
  AGE_BAND_YEARS,
  BUDGET_LABELS,
  CONDITION_LABELS,
  COOKING_FUEL_LABELS,
  HOME_FIELD_LABELS,
  INDOOR_HABIT_LABELS,
  WINDOW_SEAL_LABELS,
} from './labels';

/**
 * Raw values (in lower case) and the words shown for them; an empty word leaves that value out.
 * A map, not an object, so a value such as "constructor" finds nothing and is shown as written.
 */
type ValueWords = ReadonlyMap<string, string>;

interface FieldReading {
  /** What the quote is evidence for: a person's or an outing's own label, or a home field's name. */
  readonly subject: string;
  readonly words: ValueWords;
}

/**
 * A kind word, then any colon, dot or space, then the name. The guard matches field names
 * ignoring case and punctuation, so `Person: Dadi` reaches the card as well as `person:Dadi`.
 */
const FIELD_NAME = /^\s*(place|person|routine|home)(?![\p{L}\p{N}])[\s:.]*(.*?)\s*$/iu;

const wordsOf = (labels: Readonly<Record<string, string>>): ValueWords =>
  new Map(Object.entries(labels));

/** People and outings are filed under their own label; a person's value is the age band or a condition. */
const LABELLED_WORDS: ReadonlyMap<string, ValueWords> = new Map([
  [
    'person',
    new Map([
      ...Object.entries(AGE_BAND_YEARS).map(([band, years]) => [band, `age ${years}`] as const),
      ...Object.entries(CONDITION_LABELS),
    ]),
  ],
  // An outing's value is its time; the offline reader files its kind, which the line above names.
  ['routine', new Map(ROUTINE_KINDS.map((kind) => [kind, ''] as const))],
]);

const HOME_READINGS: Readonly<Record<keyof HomeDraft, FieldReading>> = {
  windowSeal: { subject: HOME_FIELD_LABELS.windowSeal, words: wordsOf(WINDOW_SEAL_LABELS) },
  purifier: { subject: HOME_FIELD_LABELS.purifier, words: wordsOf({ true: 'yes', false: 'no' }) },
  cooking: { subject: HOME_FIELD_LABELS.cooking, words: wordsOf(COOKING_FUEL_LABELS) },
  habits: { subject: HOME_FIELD_LABELS.habits, words: wordsOf(INDOOR_HABIT_LABELS) },
  budget: { subject: HOME_FIELD_LABELS.budget, words: wordsOf(BUDGET_LABELS) },
};

/** Home fields by name in lower case, because the guard matches `home.windowSeal` ignoring case. */
const HOME_FIELDS: ReadonlyMap<string, FieldReading> = new Map(
  Object.entries(HOME_READINGS).map(([name, reading]) => [name.toLowerCase(), reading]),
);

function readingOf(kind: string, name: string): FieldReading | undefined {
  const words = LABELLED_WORDS.get(kind);
  if (words !== undefined) return name === '' ? undefined : { subject: name, words };
  return kind === 'home' ? HOME_FIELDS.get(name.toLowerCase()) : undefined;
}

/** The value in the field's words: each comma-separated part looked up, an unknown part as written. */
function valueWords(value: string, words: ValueWords): string {
  return value
    .split(',')
    .map((part) => part.trim())
    .map((part) => words.get(part.toLowerCase()) ?? part)
    .filter((part) => part !== '')
    .join(', ');
}

/**
 * The label a quoted field is shown under: whose or which detail it is, and the value read.
 * @example
 * quoteLabel({ field: 'person:Dadi', value: '61-plus', quote: 'Dadi 70 saal ki' }); // 'Dadi, age 61+'
 * quoteLabel({ field: 'routine:Dadi walk', value: '18:00', quote: 'shaam 6 baje' }); // 'Dadi walk, 18:00'
 * quoteLabel({ field: 'place', value: 'Dwarka', quote: 'Dwarka mein rehte' }); // 'Place'
 */
export function quoteLabel({ field, value }: ProfileQuote): string {
  const [, kindWord = '', name = ''] = FIELD_NAME.exec(field) ?? [];
  const kind = kindWord.toLowerCase();
  // The place's value is the family's own word: it is in the quote and on the line above already.
  if (kind === 'place') return 'Place';
  // A field the card cannot read keeps its name and value as written, so nothing is hidden.
  const reading = readingOf(kind, name) ?? { subject: field.trim(), words: new Map() };
  const shown = valueWords(value, reading.words);
  return shown === '' ? reading.subject : `${reading.subject}, ${shown}`;
}
