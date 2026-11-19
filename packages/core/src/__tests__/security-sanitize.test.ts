/**
 * Tests for the Unicode sanitiser applied to every piece of user text.
 *
 * Responsibility: the characters behind "Trojan Source" (CVE-2021-42574) and "ASCII smuggling" are
 * removed (bidi marks, controls, zero-width characters, Tags block, variation selectors, Hangul
 * fillers), a phone number split by any of them reaches the redactor whole, Indic text is never
 * over-stripped, whitespace collapses and the cap counts code points. Boundary: pure; invisible
 * characters are written as escapes so a reviewer can see them.
 */
import { describe, expect, it } from 'vitest';
import { redactPii } from '../privacy/redact.js';
import { sanitizeUserText } from '../security/sanitize.js';

const CAP = 500;
const PHONE = '9876543210';
/** Bidi marks, zero-width and joiner characters, the Tags block, selectors, fillers and two controls. */
const HIDDEN: readonly string[] = [
  0x202a, 0x202e, 0x2066, 0x2069, 0x200b, 0x200d, 0xfeff, 0xad, 0xe0020, 0xe0041, 0xfe0f, 0xe0100,
  0x34f, 0x3164, 0x115f, 0x180b, 0x7, 0x85,
].map((code) => String.fromCodePoint(code));
const BELL = String.fromCodePoint(0x7);

describe('sanitizeUserText', () => {
  it.each(HIDDEN)('removes hidden character %#', (mark) => {
    expect(sanitizeUserText(`dadi${mark} ki sair`, CAP)).toBe('dadi ki sair');
  });

  it('lets the redactor see a phone number split by any hidden character', () => {
    for (const mark of HIDDEN.filter((hidden) => hidden !== BELL)) {
      const split = `${PHONE.slice(0, 5)}${mark}${PHONE.slice(5)}`;
      expect(redactPii(sanitizeUserText(split, CAP)).text).toBe('[PHONE]');
    }
  });

  it('keeps tab and newline, turns CR and line separators into newlines, and collapses runs', () => {
    expect(sanitizeUserText('a\tb\r\nc\u{2028}d', CAP)).toBe('a b\nc\nd');
    expect(sanitizeUserText('a   b\n\n\n\nc', CAP)).toBe('a b\n\nc');
    expect(sanitizeUserText('  a \n b  ', CAP)).toBe('a\nb');
  });

  it('never strips visible Indic text, conjuncts or digits', () => {
    const text = 'दादी को दमा है। बच्चे ८ साल के, क्ष त्र ज्ञ, சென்னை';
    expect(sanitizeUserText(text, CAP)).toBe(text);
  });

  it('caps by code points, never splitting an emoji, and treats a bad cap as zero', () => {
    expect(sanitizeUserText('🌫️🌫️🌫️🌫️', 2)).toBe('🌫🌫');
    expect(Array.from(sanitizeUserText('x'.repeat(600), CAP))).toHaveLength(CAP);
    expect(sanitizeUserText('abc', -5)).toBe('');
    expect(sanitizeUserText('', CAP)).toBe('');
  });
});
