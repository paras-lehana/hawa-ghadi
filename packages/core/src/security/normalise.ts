/**
 * Text folding for matching: the one place that decides when two spellings are "the same".
 *
 * Responsibility: `foldForMatch` turns any brief, quote or vocabulary entry into a match key:
 * NFD → drop the nukta and joiners → drop accents after Latin
 * letters only → NFC → chandrabindu to anusvara → every decimal digit to ASCII → vulgar
 * fractions to decimals → dandas to spaces → lowercase → collapse whitespace. So इंतज़ाम
 * matches इंतजाम, सातवाँ matches सातवां, Dīwālī matches diwali and २५ reads as 25.
 * Boundary: never NFKC (it turns "1½" into "11⁄2"); display text is plain NFC
 * (`toDisplayText`); parsing and the evidence guard both run on the folded key.
 */

const DEVANAGARI_NUKTA = /\u{93C}/gu;
/** ZWNJ, ZWJ and the soft hyphen change rendering, never meaning. */
const JOINERS = /\u{200C}|\u{200D}|\u{AD}/gu;
/** Accents are stripped only after Latin letters: stripping Indic vowel signs destroys words. */
const LATIN_ACCENTS = /(\p{Script=Latin})\p{M}+/gu;
const CHANDRABINDU = /\u{901}/gu;
const ANUSVARA = '\u{902}';
const DANDAS = /[\u{964}\u{965}]/gu;
const WHITESPACE_RUN = /\s+/g;

/**
 * A decimal digit outside ASCII: Devanagari ९, Bengali ৯, Tamil ௯, Thai ๙, full-width ９,
 * mathematical bold 𝟗 and the rest of `\p{Nd}`. Number patterns use `\d`, which without the
 * `u` flag is only [0-9], so a phone typed as "९८७६५४३२१०" or "𝟗𝟖𝟕𝟔𝟓𝟒𝟑𝟐𝟏𝟎" would otherwise
 * slip past the PII redactor and the number guards.
 */
const NON_ASCII_DIGIT = /(?![0-9])\p{Nd}/gu;
const ONE_DIGIT = /^\p{Nd}$/u;

/**
 * Unicode encodes every decimal digit in contiguous runs of ten, 0 to 9 in order (a Unicode
 * stability policy), so a digit's value is its distance from the start of its run, modulo
 * ten. Runs can sit back to back: the longest is the five mathematical digit sets,
 * U+1D7CE–U+1D7FF, fifty code points long, which bounds the walk back.
 */
const DIGITS_PER_RUN = 10;
const LONGEST_DIGIT_RUN = 50;

/** ½ ¼ ¾ as decimals; a leading digit keeps its place ("1½" → "1.5"), a lone one gains a 0. */
const VULGAR_FRACTIONS: readonly (readonly [RegExp, string])[] = [
  [/(\d?)½/g, '.5'],
  [/(\d?)¼/g, '.25'],
  [/(\d?)¾/g, '.75'],
];

/**
 * The ASCII spelling of one decimal digit from any script.
 * @example
 * asciiDigit('९'); // '9'
 * asciiDigit('𝟗'); // '9'
 */
function asciiDigit(digit: string): string {
  const codePoint = digit.codePointAt(0) ?? 0;
  let offset = 0;
  while (
    offset < LONGEST_DIGIT_RUN &&
    ONE_DIGIT.test(String.fromCodePoint(codePoint - offset - 1))
  ) {
    offset += 1;
  }
  return String(offset % DIGITS_PER_RUN);
}

/**
 * Spells every decimal digit in ASCII so one set of patterns covers every script a family
 * types in, and every look-alike digit set a person might use to slip a number past them.
 * The lambda passes the digit alone, never `replace`'s offset and input arguments.
 * @example
 * asciiDigits('२५ km'); // '25 km'
 */
export function asciiDigits(text: string): string {
  // One linear scan; the run walk (at most fifty steps) happens once per
  // non-ASCII digit, so an all-ASCII brief pays for that scan only.
  return text.replace(NON_ASCII_DIGIT, (digit) => asciiDigit(digit));
}

function decimalFractions(text: string): string {
  return VULGAR_FRACTIONS.reduce(
    (current, [pattern, decimal]) =>
      current.replace(
        pattern,
        (_match, whole: string) => `${whole === '' ? '0' : whole}${decimal}`,
      ),
    text,
  );
}

/**
 * Display form: canonical composition only, so precomposed and decomposed input look and
 * compare the same without losing any visible character.
 * @example
 * toDisplayText('इंतज\u{93C}ाम') === toDisplayText('इंतज़ाम'); // true (decomposed vs precomposed)
 */
export function toDisplayText(text: string): string {
  return text.normalize('NFC');
}

/**
 * The match key for parsing and evidence checks (steps a–k).
 * @example
 * foldForMatch('इंतज़ाम') === foldForMatch('इंतजाम'); // true
 * foldForMatch('₹२,५०,०००'); // '₹2,50,000'
 * foldForMatch('1½ Lakh'); // '1.5 lakh'
 */
export function foldForMatch(text: string): string {
  const letters = text
    .normalize('NFD')
    .replace(DEVANAGARI_NUKTA, '')
    .replace(JOINERS, '')
    .replace(LATIN_ACCENTS, '$1')
    .normalize('NFC')
    .replace(CHANDRABINDU, ANUSVARA);
  return decimalFractions(asciiDigits(letters))
    .replace(DANDAS, ' ')
    .toLowerCase()
    .replace(WHITESPACE_RUN, ' ')
    .trim();
}
