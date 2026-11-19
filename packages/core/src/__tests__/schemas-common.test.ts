/**
 * Tests for the shared schema primitives, the limits and the provenance and privacy contracts.
 *
 * Responsibility: pin the clock, date and range formats, that a free-text field leaves the schema
 * sanitised and PII-redacted (and fails when nothing is left), that the limits agree with each
 * other, and that provenance and redaction counts reject nonsense. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import * as schemas from '../schemas/index.js';

const accepts = (
  schema: { safeParse: (value: unknown) => { success: boolean } },
  value: unknown,
): boolean => schema.safeParse(value).success;

describe('formats', () => {
  it.each([
    [schemas.hhmmSchema, ['00:00', '07:30', '23:59'], ['24:00', '7:30', '12:60', '', '0730']],
    [
      schemas.isoDateSchema,
      ['2026-11-19', '2026-02-31'],
      ['2026-13-01', '2026-00-10', '19-11-2026', '2026-11-32'],
    ],
    [
      schemas.localHourSchema,
      ['2026-11-19T07:00', '2026-11-19T23:00'],
      ['2026-11-19T07:30', '2026-11-19T24:00', '2026-11-19'],
    ],
    [schemas.planDaySchema, ['today', 'tomorrow'], ['yesterday', '']],
    [schemas.idSchema, ['p1', 'school-run-1'], ['', '   ', 'x'.repeat(41)]],
    [schemas.labelSchema, ['Dadi'], ['', ' ', 'x'.repeat(81)]],
    [schemas.lineSchema, ['One sentence.'], ['', 'x'.repeat(401)]],
  ])('%#', (schema, good, bad) => {
    expect(good.every((value) => accepts(schema, value))).toBe(true);
    expect(bad.some((value) => accepts(schema, value))).toBe(false);
  });

  it('turns a clock time into minutes since midnight', () => {
    expect([
      schemas.minutesOfDay('00:00'),
      schemas.minutesOfDay('07:30'),
      schemas.minutesOfDay('23:59'),
    ]).toEqual([0, 450, 1439]);
  });

  it('orders a range low to high', () => {
    expect(accepts(schemas.rangeSchema, { low: 1, mid: 2, high: 3 })).toBe(true);
    expect(accepts(schemas.rangeSchema, { low: 1, mid: 1, high: 1 })).toBe(true);
    expect(accepts(schemas.rangeSchema, { low: 3, mid: 2, high: 1 })).toBe(false);
    expect(accepts(schemas.rangeSchema, { low: 1, mid: 2 })).toBe(false);
  });
});

describe('userTextFieldSchema', () => {
  const field = schemas.userTextFieldSchema(60);

  it.each([
    [' Dwarka\u{202E} 9876543210 ', 'Dwarka [PHONE]'],
    ['Ask a@b.in now', 'Ask [EMAIL] now'],
    ['98765\u{E0020}43210', '[PHONE]'],
    ['दादी\u{200B}', 'दादी'],
  ])('cleans %j to %j', (typed, clean) => expect(field.parse(typed)).toBe(clean));

  it('fails when nothing is left after cleaning, or the field is too long', () => {
    expect(accepts(field, '\u{200B}\u{202E}')).toBe(false);
    expect(accepts(field, '   ')).toBe(false);
    expect(accepts(field, 'x'.repeat(61))).toBe(false);
    expect(accepts(schemas.userTextFieldSchema(5), 'abcde')).toBe(true);
  });

  it('keeps its string type, so partial() and the JSON Schema still work', () => {
    expect(schemas.userTextFieldSchema(10).type).toBe('string');
  });
});

describe('limits', () => {
  it('agree with each other', () => {
    expect(schemas.MAX_READING_PM25_UGM3).toBeLessThanOrEqual(schemas.MAX_PM25_UGM3);
    expect(schemas.MAX_PM25_UGM3).toBeLessThan(schemas.MAX_HOURLY_CONC_UGM3);
    expect(schemas.MAX_AQI).toBe(500);
    expect(schemas.PLAN_HOURS).toBe(48);
    expect(schemas.MAX_SERIES_HOURS).toBeGreaterThanOrEqual(schemas.PLAN_HOURS + 24);
  });

  it('bound India to a box that holds the mainland and excludes the neighbours', () => {
    const inside = (lat: number, lon: number): boolean =>
      lat >= schemas.INDIA_BOUNDS.minLat &&
      lat <= schemas.INDIA_BOUNDS.maxLat &&
      lon >= schemas.INDIA_BOUNDS.minLon &&
      lon <= schemas.INDIA_BOUNDS.maxLon;
    expect([inside(28.6, 77.2), inside(8.5, 76.9), inside(34.1, 74.8)]).toEqual([true, true, true]);
    expect([inside(51.5, -0.1), inside(1.3, 103.8), inside(-33.9, 151.2)]).toEqual([
      false,
      false,
      false,
    ]);
  });
});

describe('provenance and redaction counts', () => {
  const provenance = {
    mode: 'gemini',
    models: ['gemini-3.5-flash-lite'],
    latencyMs: 820,
    steps: [{ name: 'model', engine: 'gemini', ms: 800 }],
  };

  it.each([
    ['a Gemini answer', provenance, true],
    [
      'an offline answer with a reason',
      { ...provenance, mode: 'offline', reason: 'daily_quota', models: [] },
      true,
    ],
    ['an unknown reason', { ...provenance, reason: 'bored' }, false],
    ['negative latency', { ...provenance, latencyMs: -1 }, false],
    ['a fractional latency', { ...provenance, latencyMs: 1.5 }, false],
    ['seven models', { ...provenance, models: Array.from({ length: 7 }, () => 'm') }, false],
    ['an extra key', { ...provenance, extra: 1 }, false],
  ])('%s', (_name, value, expected) =>
    expect(accepts(schemas.provenanceSchema, value)).toBe(expected),
  );

  it('counts a redaction type at least once', () => {
    expect(accepts(schemas.redactionCountSchema, { type: 'phone', count: 1 })).toBe(true);
    expect(accepts(schemas.redactionCountSchema, { type: 'phone', count: 0 })).toBe(false);
    expect(accepts(schemas.redactionCountSchema, { type: 'passport', count: 1 })).toBe(false);
  });
});
