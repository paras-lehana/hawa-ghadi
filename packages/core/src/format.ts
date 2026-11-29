/**
 * Reader-facing number and text formatting.
 *
 * Responsibility: turn plan numbers into the strings the web, the share text and the offline
 * writers interpolate: rounding, Indian digit grouping for rupees (₹1,500), the article a number
 * takes ("an 8 km trip") and a word-boundary clip that keeps rule text inside schema bounds.
 * Boundary: formatting only; the engines keep full precision and round once, here, for display.
 */

/** `en-IN` gives the lakh grouping (1,50,000) Indian readers expect. */
const INDIAN_GROUPING = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

const RUPEE_SIGN = '₹';

/** Crore, lakh, thousand and hundred: a number is read aloud from its largest place ("8,00,000" is "eight lakh"). */
const PLACE_VALUES = [10_000_000, 100_000, 1_000, 100] as const;
/** The leading numbers under 100 read with a vowel sound: eight, eleven, eighteen, eighty to eighty-nine. */
const VOWEL_SOUND_LEAD = /^(?:8\d?|1[18])$/;

/** The number a figure is read aloud from: 18 of 18,500 ("eighteen thousand"), 8 of 850 ("eight hundred"). */
function leadingNumber(whole: number): number {
  const place = PLACE_VALUES.find((size) => whole >= size);
  return place === undefined ? whole : leadingNumber(Math.floor(whole / place));
}

/**
 * "a" or "an" before a number written in figures, by how it is read aloud.
 * @example
 * articleFor(8); // 'an' ("an 8 km trip")
 * articleFor(12); // 'a'
 */
export function articleFor(value: number): 'a' | 'an' {
  const vowel =
    Number.isFinite(value) &&
    value >= 0 &&
    VOWEL_SOUND_LEAD.test(String(leadingNumber(Math.floor(value))));
  return vowel ? 'an' : 'a';
}

/**
 * Rounds to a number of decimals (half away from zero), so tables and sentences agree.
 * @example
 * roundTo(2.345, 1); // 2.3
 */
export function roundTo(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

/**
 * Formats rupees with Indian digit grouping, rounded to whole rupees.
 * @example
 * formatInr(150000); // '₹1,50,000'
 * formatInr(-2500); // '-₹2,500'
 */
export function formatInr(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}${RUPEE_SIGN}${INDIAN_GROUPING.format(Math.abs(Math.round(amount)))}`;
}

/**
 * Shortens text to at most `max` characters on a word boundary, adding an ellipsis, so model
 * and rule text stays inside schema bounds instead of failing validation.
 * @example
 * clipText('one two three', 9); // 'one two…'
 */
export function clipText(text: string, max: number): string {
  const trimmed = text.trim();
  if (trimmed.length <= max) return trimmed;
  const slice = trimmed.slice(0, Math.max(0, max - 1));
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 0 ? slice.slice(0, lastSpace) : slice;
  return `${cut.trimEnd()}…`;
}
