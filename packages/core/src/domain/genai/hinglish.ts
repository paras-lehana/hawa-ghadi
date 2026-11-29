/**
 * The Hinglish table: how families actually write about themselves, mapped to the closed
 * vocabularies the household contract uses.
 *
 * Responsibility: kinship words with the age band they imply, conditions, outings, ways of
 * travelling, cooking fuels, indoor habits, window and budget words, and the time-of-day and
 * unit words around a number. English, Hindi (Devanagari) and Hinglish (Hindi in Roman letters)
 * sit side by side, because one household writes all three in one sentence. Boundary: data only.
 * Patterns run on text already folded by `foldForMatch` (lowercase, ASCII digits, no nukta, so
 * Devanagari entries are spelt without the dot: लडकी, झाडू). The offline reader and the quote
 * guard both read this one table, so they can never disagree. Grade D: our reading of common usage.
 */
import type {
  AgeBand,
  Budget,
  Condition,
  CookingFuel,
  IndoorHabit,
  RoutineKind,
  TravelMode,
  WindowSeal,
} from '../../schemas/household.js';

/** A pattern and what it means; the first matching entry of an ordered table wins. */
export type Lexicon<V> = readonly (readonly [RegExp, V])[];

export interface KinEntry {
  readonly pattern: RegExp;
  /** Band the word implies when the text gives no age. */
  readonly ageBand: AgeBand;
  /** Fixed label (the speaker is "Me"); otherwise the family's own word is the label. */
  readonly label?: string;
}

/** Who is in the family. A child without a stated age defaults to school age; the form asks. */
export const KIN_WORDS: readonly KinEntry[] = [
  {
    pattern:
      /\b(?:dadi|dada|nani|nana)(?:ji)?\b|\bgrand(?:mother|father|ma|pa)\b|दादी|दादा|नानी|नाना/,
    ageBand: '61-plus',
  },
  { pattern: /\b(?:baby|infant|shishu)\b|शिशु/, ageBand: 'under-1' },
  { pattern: /\btoddler\b/, ageBand: '1-5' },
  {
    pattern:
      /\b(?:beta|beti|bete|betiya|bachcha|bachche|bachchi|bacche|bachha|ladka|ladki|son|daughter|kid|kids|child|children)\b|बेटा|बेटी|बच्चा|बच्चे|बच्ची|लडका|लडकी/,
    ageBand: '6-10',
  },
  {
    pattern:
      /\b(?:mummy|mom|mother|maa|papa|dad|father|wife|husband|biwi|patni|pati|bhai|behen|bahan|didi|bhabhi)\b|मम्मी|पापा|पत्नी|पति|भाई|बहन|दीदी|भाभी/,
    ageBand: '16-60',
  },
  {
    pattern: /\bmain\b(?! (?:road|market|gate|bazaar|bazar))|\bi\b|\bmyself\b|\bmujhe\b|मैं|मुझे/,
    ageBand: '16-60',
    label: 'Me',
  },
];

/** Age words: a number followed by one of these. Years first, months second (under a year is "under-1"). */
export const YEAR_UNITS = /(?<![\d.])(\d{1,2}) ?(?:saal|sal|years?|yrs?|yr|y\/o|baras|वर्ष|साल)/;
export const MONTH_UNITS = /(?<![\d.])(\d{1,2}) ?(?:mahine|mahina|months?|mths?|महीने|महीना)/;
/** An age given in months becomes whole years for the age band. */
export const MONTHS_PER_YEAR = 12;
/** Upper age (years, inclusive) of each band below the last; older is "61-plus". */
export const AGE_BAND_UPPER: readonly (readonly [number, AgeBand])[] = [
  [0, 'under-1'],
  [5, '1-5'],
  [10, '6-10'],
  [15, '11-15'],
  [60, '16-60'],
];

export const CONDITION_WORDS: Lexicon<Condition> = [
  [/\basthma\b|\bashtma\b|\bdama\b|अस्थमा|दमा/, 'asthma'],
  [/\bcopd\b|chronic bronchitis|emphysema|फेफडे की बीमारी/, 'copd'],
  [/\bheart\b|\bcardiac\b|dil (?:ki|ka|ke)|हार्ट|दिल(?!्)/, 'heart'],
  [/pregnan|\bgarbh|\bexpecting\b|गर्भवती|प्रेग्नेंट/, 'pregnancy'],
];

/** What kind of outing a clause describes; the order is the priority when a clause names two. */
export const ROUTINE_WORDS: Lexicon<RoutineKind> = [
  [/\bschool\b|स्कूल/, 'school-run'],
  [/construction|\bdelivery\b|dihadi|\bkhet\b|\bthela\b|outdoor work|मजदूरी|ठेला/, 'outdoor-work'],
  [/\boffice\b|\bcommute\b|\bcollege\b|\bjob\b|kaam (?:pe|par)|ऑफिस|दफ्तर|काम पर/, 'commute'],
  [
    /\bmarket\b|sabzi|sabji|shopping|dukaan|dukan|\bbazaar\b|\bbazar\b|grocery|errand|सब्जी|बाजार|दुकान/,
    'errand',
  ],
  [/exercise|\bjog(?:ging)?\b|\brunning\b|\bgym\b|\byoga\b|workout|kasrat|कसरत|दौड/, 'exercise'],
  [/\bplay(?:ing)?\b|\bkhel|playground|cricket|football|खेल/, 'outdoor-play'],
  [/\bwalk(?:s|ing)?\b|\bsair\b|tahal|tehal|ghoom|सैर|टहल|घूम/, 'walk'],
];

/** How a trip is made; "school bus" is tested before "bus", the car before "on foot". */
export const MODE_WORDS: Lexicon<TravelMode> = [
  [/school ?bus|स्कूल बस/, 'school-bus'],
  [/\bmetro\b|मेट्रो/, 'metro'],
  [/\bbus\b|(?<![ऀ-ॿ])बस(?![ऀ-ॿ])/, 'bus'],
  [/\bac (?:car|cab)\b|\bcab\b|\btaxi\b|\buber\b|\bola\b/, 'car-closed-ac'],
  [/\bbike\b|scooty|scooter|motorcycle|two ?wheeler|activa|बाइक|स्कूटर/, 'two-wheeler'],
  [/\bauto\b|rickshaw|ऑटो|रिक्शा/, 'auto'],
  [/\bcycl(?:e|ing)\b|bicycle|साइकिल/, 'cycle'],
  [/\bcar\b|\bgaadi\b|\bgadi\b|कार|गाडी/, 'car-windows-open'],
  [/paidal|on foot|\bwalk(?:ing)?\b|पैदल/, 'on-foot'],
];

/** Cooking fuel; "cylinder" is the everyday word for LPG, so it comes last. */
export const FUEL_WORDS: Lexicon<CookingFuel> = [
  [/induction|इंडक्शन/, 'induction'],
  [/\bpng\b|piped gas|pipe gas|pipeline gas/, 'png'],
  [/kerosene|mitti k[ae] tel|मिट्टी का तेल/, 'kerosene'],
  [
    /chul+ha|chulah|lakdi|\bupla\b|\bupale\b|\bkande\b|firewood|wood stove|biomass|चूल्हा|लकडी|उपले/,
    'biomass',
  ],
  [/\blpg\b|cylinder|सिलेंडर|सिलिंडर/, 'lpg'],
];

/** Indoor habits; a clause can name several. Frying and sweeping carry the context that makes them a habit. */
export const HABIT_WORDS: Lexicon<IndoorHabit> = [
  [/agarbatt?i|incense|dhoop|dhup|अगरबत्ती|धूप/, 'incense'],
  [/kachh?ua|mosquito coil|machhar coil|\bcoil\b|कछुआ|मच्छर/, 'mosquito-coil'],
  [/cigarette|\bbeedi\b|\bbidi\b|hookah|\bsmok(?:es|ing)\b|सिगरेट|बीडी|हुक्का/, 'smoking-indoors'],
  [/candle|mom ?batti|मोमबत्ती/, 'candles'],
  [/angeethi|angithi|\bsigri\b|coal heater|coal fire|अंगीठी|सिगडी/, 'coal-angithi'],
  [/kerosene heater|tel ka heater|तेल का हीटर/, 'kerosene-heater'],
  [
    /(?=.*(?:\broz\b|daily|every ?day|most days|hamesha|रोज))(?=.*(?:\bfry|talna|talte|pakode|तलना|तलते|पकौडे))/,
    'frying-most-days',
  ],
  [/(?!.*(?:\bwet\b|geela|pocha|mop))(?:jhadu|jhaadu|broom|\bsweep|झाडू)/, 'dry-sweeping'],
];

export const SEAL_WORDS: Lexicon<WindowSeal> = [
  [/leaky|draught|gaps? (?:in|around)|hawa (?:aati|ghus)|खिडकियां खुली/, 'leaky'],
  [/well[- ]sealed|\bsealed\b|double glaz|\bupvc\b|खिडकियां बंद/, 'well-sealed'],
];

/** An outing the family says can move; anything else is read as fixed, so no move is suggested on a guess. */
export const FLEXIBLE_WORDS =
  /flexible|any ?time|kabhi bhi|jab chahe|jab bhi|whenever|time badal sak|badal sakt|kisi bhi time|koi bhi time|लचीला|कभी भी|बदल सकत|किसी भी समय|कोई भी समय/;

export const PURIFIER_WORD = /purifier|प्यूरीफायर/;
/** Words that turn "purifier" into "no purifier". */
export const NEGATION_WORD = /\bno\b|\bnahi\b|\bnahin\b|\bwithout\b|\bbina\b|\bdon'?t\b|नहीं|बिना/;

export const BUDGET_WORDS: Lexicon<Budget> = [
  [/no spend|free only|zero budget|kuch kharch nahi|bina kharch|मुफ्त/, 'no-spend'],
  [/any budget|unlimited|koi budget nahi|budget koi nahi/, 'any'],
];
/** A rupee amount in a clause that talks about budget or spending. */
export const BUDGET_CONTEXT = /budget|kharch|kharcha|spend|खर्च|बजट/;
export const RUPEE_AMOUNT = /₹ ?(\d[\d,]*)|(\d[\d,]*) ?(?:rupees?|rs\b|rupaye|tak|रुपये)/;

/** Time-of-day words around a clock number: morning keeps it, these push a small hour into the afternoon. */
export const MORNING_WORDS = /subah|subha|savere|morning|सुबह|सवेरे/;
export const AFTERNOON_WORDS = /dopahar|afternoon|shaam|\bsham\b|evening|raat|night|दोपहर|शाम|रात/;
/** Suffixes that make a bare number a clock time ("9 baje", "6 pm", "7 pe"). */
export const TIME_SUFFIX = /^(?:am|pm|a\.m\.|p\.m\.|baje|bje|बजे|pe|par|पर)$/;
export const DURATION_UNITS =
  /(?<![\d.])(\d{1,3}(?:\.\d)?) ?(min(?:ute)?s?|ghant[ae]|hours?|hrs?|मिनट|घंटा|घंटे)/;
export const DISTANCE_UNITS =
  /(?<![\d.])(\d{1,3}(?:\.\d)?) ?(?:km|kms|kilomet(?:er|re)s?|kilo|किमी|किलोमीटर)/;
