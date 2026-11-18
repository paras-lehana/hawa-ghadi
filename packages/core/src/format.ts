/**
 * Reader-facing number and text formatting.
 *
 * Responsibility: turn plan numbers into the strings the web, the share text and the offline
 * writers interpolate: rounding, Indian digit grouping for rupees (₹1,500), and a word-boundary
 * clip that keeps rule text inside schema bounds. Boundary: formatting only; the engines keep
 * full precision and round once, here, for display.
 */

/** `en-IN` gives the lakh grouping (1,50,000) Indian readers expect. */
const INDIAN_GROUPING = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

const RUPEE_SIGN = '₹';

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
