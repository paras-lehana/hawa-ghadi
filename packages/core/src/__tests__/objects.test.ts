/**
 * Tests for the optional-field copier.
 *
 * Responsibility: defined fields are copied with their values (including falsy ones),
 * undefined fields are absent rather than present-as-undefined, and only own fields are
 * read. Boundary: plain records; no domain data.
 */
import { describe, expect, it } from 'vitest';
import { withoutUndefined } from '../objects.js';

describe('withoutUndefined', () => {
  it('keeps every defined field, falsy values included, and drops the undefined ones', () => {
    const kept = withoutUndefined({ city: 'Pune', guests: 0, flexible: false, note: undefined });
    expect(kept).toEqual({ city: 'Pune', guests: 0, flexible: false });
    expect(Object.keys(kept)).toEqual(['city', 'guests', 'flexible']);
  });

  it('copies only own fields, never inherited ones', () => {
    const inherited: { readonly city?: string } = Object.create({ city: 'from the prototype' });
    expect(withoutUndefined(inherited)).toEqual({});
  });

  it('returns an empty record for a record of undefined fields', () => {
    expect(withoutUndefined({ city: undefined, guests: undefined })).toEqual({});
  });
});
