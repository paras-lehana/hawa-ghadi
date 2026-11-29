/**
 * Tests for services/model-json.ts: fenced JSON, the forgiving second pass, hidden characters and
 * failure hints that never quote the reply.
 */
import { describe, expect, it } from 'vitest';
import { cleanModelStrings, dropBlankStrings, parseModelJson } from '../services/model-json.js';
import { answerSchema } from './helpers.js';

describe('model JSON', () => {
  it('parses fenced JSON, drops blank strings on a second pass and names failures without the text', () => {
    expect(dropBlankStrings({ a: '', b: [' ', 'x'], c: { d: '' } })).toEqual({ b: ['x'], c: {} });
    expect(parseModelJson('{"answer":"x","note":""}', answerSchema)).toEqual({
      ok: true,
      value: { answer: 'x' },
    });
    expect(parseModelJson('{"answer":"","note":"n"}', answerSchema).ok).toBe(false);
    const notJson = parseModelJson('secret words', answerSchema);
    expect(notJson.ok ? '' : notJson.error.internalHint).toBe('model output is not JSON');
    const invalid = parseModelJson('{"answer":3}', answerSchema);
    expect(invalid.ok ? '' : invalid.error.internalHint).toBe(
      'model output failed schema validation',
    );
  });

  it('removes hidden and bidi characters from every string the model returns', () => {
    const hidden = {
      paragraphs: ['Walk at \u{202E}14:00\u{2066}.'],
      nested: { list: ['a\u{200B}b', 3] },
    };
    expect(cleanModelStrings(hidden)).toEqual({
      paragraphs: ['Walk at 14:00.'],
      nested: { list: ['ab', 3] },
    });
    expect(parseModelJson(String.raw`{"answer":"x‮y"}`, answerSchema)).toEqual({
      ok: true,
      value: { answer: 'xy' },
    });
  });
});
