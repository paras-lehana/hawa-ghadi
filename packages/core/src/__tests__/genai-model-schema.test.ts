/**
 * Tests for the zod to JSON Schema conversion of the model-output contracts.
 *
 * Responsibility: every job's reply schema converts, at every depth, without the keys the Gemini
 * endpoint rejects ($schema, additionalProperties, minItems, maxItems) while the structure
 * (properties, required fields, closed enums) survives. Boundary: pure.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { toModelJsonSchema } from '../genai/model-schema.js';
import { askResponseSchema, explainResponseSchema, profileDraftSchema } from '../schemas/api.js';
import { AGE_BANDS } from '../schemas/household.js';

const REMOVED = ['$schema', 'additionalProperties', 'minItems', 'maxItems'];
const keysDeep = (value: unknown): string[] =>
  typeof value !== 'object' || value === null
    ? []
    : Object.entries(value).flatMap(([key, child]) => [key, ...keysDeep(child)]);

describe('toModelJsonSchema', () => {
  const contracts = [
    profileDraftSchema,
    explainResponseSchema.pick({ paragraphs: true }),
    askResponseSchema.omit({ provenance: true }),
  ];

  it('strips the unsupported keys at every depth of every job schema', () => {
    for (const contract of contracts) {
      const keys = keysDeep(toModelJsonSchema(contract));
      expect(keys.filter((key) => REMOVED.includes(key))).toEqual([]);
      expect(keys).toContain('properties');
    }
  });

  it('keeps required fields, nested arrays and closed enums', () => {
    const draft = toModelJsonSchema(profileDraftSchema);
    expect(draft['required']).toEqual(
      expect.arrayContaining(['people', 'routines', 'quotes', 'missing']),
    );
    expect(JSON.stringify(draft)).toContain(JSON.stringify(AGE_BANDS));
    expect(
      JSON.stringify(toModelJsonSchema(z.object({ list: z.array(z.string()).min(1).max(3) }))),
    ).toContain('"items"');
  });
});
