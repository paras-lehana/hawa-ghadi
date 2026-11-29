/**
 * Server-clock check for the client's `today`.
 *
 * Responsibility: reject a request whose `today` is more than a day from India's date by the
 * server's clock. The plan takes its 48 hours from `today`, the forecast covers only the place's
 * yesterday to tomorrow and answer caches key on it, so a caller choosing its own "today" would
 * only get partial plans and a way to defeat the caches. Boundary: judges only a well-formed
 * date (a missing or malformed one is the schema's to report) and never echoes the value.
 */
import { addDaysIso, appError, isoDateSchema } from '@hawa-ghadi/core';
import type { RequestHandler } from 'express';
import { sendError } from '../http/respond.js';
import { INDIA_TIME_ZONE, localDate } from '../time.js';

/** Every time zone in use (UTC-12 to UTC+14) is under a day from India's, so an honest client passes. */
const TODAY_SKEW_DAYS = [-1, 0, 1] as const;

/** Fixed copy in the validator's "field: problem" shape; never interpolates the value. */
export const TODAY_MISMATCH_MESSAGE =
  'today: must be today’s date (it is checked against the server clock).';

/**
 * True when `today` is a well-formed date more than a day from India's date by the server clock
 * (a malformed value is the schema's to report, so it never counts as a contradiction).
 * @example
 * contradictsServerToday('2031-01-01', Date.UTC(2026, 10, 18, 20, 0)); // true
 * contradictsServerToday('2026-11-19', Date.UTC(2026, 10, 18, 20, 0)); // false (01:30 IST on the 19th)
 */
export function contradictsServerToday(today: string, nowMs: number): boolean {
  if (!isoDateSchema.safeParse(today).success) return false;
  const india = localDate(nowMs, INDIA_TIME_ZONE);
  return !TODAY_SKEW_DAYS.some((days) => addDaysIso(india, days) === today);
}

/**
 * Middleware for routes whose body carries `today`: a value more than a day from India's date gets
 * 400 VALIDATION_FAILED before the schema runs.
 * @example
 * router.post('/ai/explain', limiter, json, requireServerToday(Date.now), validate(schema, handle));
 */
export function requireServerToday(now: () => number): RequestHandler {
  return (req, res, next) => {
    const body: unknown = req.body;
    const claimed = typeof body === 'object' && body !== null && 'today' in body ? body.today : '';
    if (typeof claimed === 'string' && contradictsServerToday(claimed, now())) {
      sendError(res, appError('VALIDATION_FAILED', TODAY_MISMATCH_MESSAGE));
      return;
    }
    next();
  };
}
