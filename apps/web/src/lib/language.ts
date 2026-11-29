/**
 * Which parts of a text are Hindi.
 *
 * Responsibility: for text the app shows but did not write (the family's own words, a model's
 * answer, a place name), say where the Devanagari is, so each Hindi part can carry lang="hi" and a
 * screen reader switches to a Hindi voice for it (WCAG 3.1.2, language of parts). Boundary:
 * script detection only; Hinglish written in Latin letters stays in the page's language.
 */

/** A stretch of text that is either Hindi (Devanagari words) or not. */
export interface TextRun {
  readonly text: string;
  readonly hindi: boolean;
}

/** Devanagari words joined by spaces, commas or dandas form one Hindi run. */
const HINDI_RUN = /\p{Script=Devanagari}+(?:[\s,।॥]+\p{Script=Devanagari}+)*/gu;
const DEVANAGARI_LETTER = /\p{Script=Devanagari}/gu;
const LATIN_LETTER = /\p{Script=Latin}/gu;

/**
 * "hi" when Devanagari letters outnumber Latin ones, otherwise undefined (the page language applies).
 * @example
 * langOf('दादी को दमा है'); // 'hi'
 * langOf('Hawa Ghadi (हवा घड़ी) plans your day'); // undefined
 */
export function langOf(text: string): 'hi' | undefined {
  const devanagari = text.match(DEVANAGARI_LETTER)?.length ?? 0;
  const latin = text.match(LATIN_LETTER)?.length ?? 0;
  return devanagari > latin ? 'hi' : undefined;
}

/**
 * The text cut into Hindi and other runs, in order; joined back they are the original text.
 * @example
 * scriptRuns('Hawa Ghadi (हवा घड़ी)'); // [{ text: 'Hawa Ghadi (', hindi: false }, { text: 'हवा घड़ी', hindi: true }, { text: ')', hindi: false }]
 */
export function scriptRuns(text: string): TextRun[] {
  const runs: TextRun[] = [];
  let next = 0;
  for (const match of text.matchAll(HINDI_RUN)) {
    if (match.index > next) runs.push({ text: text.slice(next, match.index), hindi: false });
    runs.push({ text: match[0], hindi: true });
    next = match.index + match[0].length;
  }
  if (next < text.length) runs.push({ text: text.slice(next), hindi: false });
  return runs;
}
