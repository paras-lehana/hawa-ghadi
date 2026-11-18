/**
 * Model JSON parsing — the step between a model's reply text and a typed value.
 *
 * Responsibility: strip a markdown fence, parse JSON and validate it with the core zod contract,
 * with one forgiving second pass that drops blank strings (models without constrained decoding
 * send `""` for optional fields). Boundary: pure; errors carry a fixed hint, never the reply.
 */
import { type Result, appError, err, ok } from '@hawa-ghadi/core';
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
    raw = JSON.parse(unfenced);
  } catch {
    return err(appError('UPSTREAM_FAILURE', undefined, 'model output is not JSON'));
  }
  const parsed = schema.safeParse(raw);
  const retried = parsed.success ? parsed : schema.safeParse(dropBlankStrings(raw));
  return retried.success
    ? ok(retried.data)
    : err(appError('UPSTREAM_FAILURE', undefined, 'model output failed schema validation'));
}
