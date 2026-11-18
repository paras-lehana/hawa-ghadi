/**
 * Request validation against the shared core zod schemas.
 *
 * Responsibility: reject a malformed body or query with a 400 envelope before any handler runs,
 * and hand handlers a typed, already cleaned value (core's user-text fields sanitise and redact as
 * they parse). Boundary: messages come from issue codes and schema paths only; input is never echoed.
 */
import { appError, clipText } from '@hawa-ghadi/core';
import type { Request, RequestHandler, Response } from 'express';
import type { z } from 'zod';
import { sendError } from '../http/respond.js';

/** Enough issues to fix a form without a wall of text. */
const MAX_REPORTED_ISSUES = 3;
/** Short enough for a phone banner. */
const MAX_MESSAGE_CHARS = 300;
/** Codes whose messages describe only a bound or carry fixed copy written in the core schemas. */
const SAFE_MESSAGE_CODES: ReadonlySet<string> = new Set(['too_small', 'too_big', 'custom']);
/** Path segments are schema keys or indices; anything else shows as "?". */
const SAFE_PATH_SEGMENT = /^[A-Za-z0-9_]{1,40}$/;
/** Fixed phrases for the other codes; an unrecognised-key message would echo input. */
const PHRASE_BY_CODE: Readonly<Record<string, string>> = {
  invalid_type: 'is missing or has the wrong type',
  invalid_value: 'is not one of the allowed options',
  invalid_format: 'is not in the expected format',
  invalid_union: 'does not match any accepted shape',
  unrecognized_keys: 'contains fields that are not allowed',
};

/** One short, input-free sentence for the first few issues. */
function describeIssues(issues: z.ZodError['issues']): string {
  const parts = issues.slice(0, MAX_REPORTED_ISSUES).map((issue) => {
    const path = issue.path.map((part) => (SAFE_PATH_SEGMENT.test(String(part)) ? part : '?'));
    const phrase = SAFE_MESSAGE_CODES.has(issue.code)
      ? issue.message
      : (PHRASE_BY_CODE[issue.code] ?? 'is invalid');
    return `${path.length > 0 ? path.join('.') : 'request'}: ${phrase}`;
  });
  return clipText(parts.join('; '), MAX_MESSAGE_CHARS);
}

/**
 * Validates `req.body` (or `req.query`) with `schema`, then calls `handle` with the parsed value.
 * @example
 * router.get('/places', validate(placesQuerySchema, handler, 'query'));
 */
export function validate<S extends z.ZodType>(
  schema: S,
  handle: (value: z.output<S>, res: Response, req: Request) => Promise<void> | void,
  source: 'body' | 'query' = 'body',
): RequestHandler {
  return async (req, res) => {
    const parsed = schema.safeParse(source === 'body' ? req.body : req.query);
    if (parsed.success) await handle(parsed.data, res, req);
    else sendError(res, appError('VALIDATION_FAILED', describeIssues(parsed.error.issues)));
  };
}
