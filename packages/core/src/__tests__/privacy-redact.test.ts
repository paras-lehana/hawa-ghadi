/**
 * Tests for PII redaction before any model call (phones, emails, UPI, bank details, Aadhaar, PAN,
 * IFSC, cards).
 *
 * Responsibility: each identifier becomes its typed placeholder and is counted, whether its digits
 * are ASCII, Devanagari or full width; the readings, ages, times and distances a family states
 * survive untouched. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import { passesLuhn, redactPii } from '../privacy/redact.js';

describe('redactPii', () => {
  it.each([
    ['call 9876543210 now', 'call [PHONE] now'],
    ['call +91 98765 43210 now', 'call [PHONE] now'],
    ['call +91-9876543210 now', 'call [PHONE] now'],
    ['call 09876543210 now', 'call [PHONE] now'],
    ['मेरा नंबर ९८७६५४३२१० है', 'मेरा नंबर [PHONE] है'],
    ['call ９８７６５４３２１０', 'call [PHONE]'],
    ['mail riya@example.com or pay riya@okaxis', 'mail [EMAIL] or pay [UPI]'],
    ['Aadhaar 2345 6789 0123', 'Aadhaar [AADHAAR]'],
    ['PAN ABCDE1234F', 'PAN [PAN]'],
    ['IFSC HDFC0001234', 'IFSC [IFSC]'],
    ['A/C no: 123456789012 at the bank', 'A/C no: [BANK_ACCOUNT] at the bank'],
    ['card 4111 1111 1111 1111', 'card [CARD]'],
  ])('redacts %j', (text, expected) => expect(redactPii(text).text).toBe(expected));

  it('redacts a card only when the Luhn check passes, and a bank number only next to a keyword', () => {
    expect(redactPii('ref 4111 1111 1111 1112').text).not.toContain('[CARD]');
    expect(redactPii('Total 123456789 rupees').text).toBe('Total 123456789 rupees');
    expect([passesLuhn('4111111111111111'), passesLuhn('4111111111111112')]).toEqual([true, false]);
  });

  it('keeps what a family states: ages, times, distances, readings and Devanagari amounts', () => {
    const text =
      'Beta 8 saal ka, school bus 7:15 pe, 12 km, PM2.5 reading 187 at 07:30, ₹२,५०० budget';
    const kept = redactPii(text);
    expect(kept.text).toBe(
      'Beta 8 saal ka, school bus 7:15 pe, 12 km, PM2.5 reading 187 at 07:30, ₹2,500 budget',
    );
    expect(kept.redactions).toEqual([]);
  });

  it('counts identifiers of one type together, in a stable order', () => {
    expect(redactPii('9876543210 or 9123456789 or a@b.in').redactions).toEqual([
      { type: 'phone', count: 2 },
      { type: 'email', count: 1 },
    ]);
  });
});
