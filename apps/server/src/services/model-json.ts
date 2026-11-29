/**
 * Model JSON parsing — the step between a model's reply text and a typed value.
 *
 * Responsibility: strip a markdown fence, parse JSON, clean every string the way user text is
 * cleaned (no control, format or bidi characters reach a guard or the browser) and validate it with
 * the core zod contract, with one forgiving second pass that drops blank strings (models without
 * constrained decoding send `""` for optional fields). Boundary: pure; errors carry a fixed hint,
 * never the reply.
 */
import { type Result, appError, err, ok, sanitizeUserText } from '@hawa-ghadi/core';
import type { z } from 'zod';

/**
 * Removes blank strings from objects (the property) and arrays (the item), recursively.
 * @example
 * dropBlankStrings({ placeQuery: '', missing: ['a', ' '] }); // { missing: ['a'] }
 */
export function dropBlankStrings(value: unknown): unknown {
  const isBlank = (item: unknown): boolean => typeof item === 'string' && item.trim() === '';
  if (Array.isArray(value)) return value.filter((item) => !isBlank(item)).map(dropBlankStrings);
  if (typeof value !== 'object' || value === null) return value;
  const kept = Object.entries(value).filter(([, item]) => !isBlank(item));
  return Object.fromEntries(kept.map(([key, item]) => [key, dropBlankStrings(item)]));
}

/**
 * Every string in a parsed reply, cleaned like user text (no cap of its own: the schema has one).
 * @example
 * cleanModelStrings({ paragraphs: ['Walk at ‮14:00'] }); // { paragraphs: ['Walk at 14:00'] }
 */
export function cleanModelStrings(value: unknown): unknown {
  if (typeof value === 'string') return sanitizeUserText(value, value.length);
  if (Array.isArray(value)) return value.map(cleanModelStrings);
  if (typeof value !== 'object' || value === null) return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, cleanModelStrings(item)]),
  );
}

/**
 * Parses model JSON (a markdown fence is tolerated) and validates it; a blank optional field is
 * rescued by the second pass, a blank required one still fails.
 * @example
 * parseModelJson('```json\n{"answer":"yes"}\n```', z.object({ answer: z.string() })); // ok
 */
export function parseModelJson<T>(text: string, schema: z.ZodType<T>): Result<T> {
  const unfenced = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  let raw: unknown;
  try {
    raw = cleanModelStrings(JSON.parse(unfenced));
  } catch {
    return err(appError('UPSTREAM_FAILURE', undefined, 'model output is not JSON'));
  }
  const parsed = schema.safeParse(raw);
  const retried = parsed.success ? parsed : schema.safeParse(dropBlankStrings(raw));
  return retried.success
    ? ok(retried.data)
    : err(appError('UPSTREAM_FAILURE', undefined, 'model output failed schema validation'));
}
