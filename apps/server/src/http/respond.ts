/**
 * Response helpers — the single place an `AppError` becomes an HTTP response.
 *
 * Responsibility: the `{ error: PublicError }` envelope with the status from core's one table,
 * and an AbortSignal that fires when the client leaves early. Boundary: `internalHint` never
 * leaves the process.
 */
import { type AppError, type Result, httpStatusFor, toPublicError } from '@hawa-ghadi/core';
import type { Response } from 'express';

/**
 * Sends the error envelope with the status mapped from the code.
 * @example
 * sendError(res, appError('NOT_FOUND')); // 404 { error: { code: 'NOT_FOUND', message } }
 */
export function sendError(res: Response, error: AppError): void {
  res.status(httpStatusFor(error.code)).json({ error: toPublicError(error) });
}

/**
 * Sends a value as JSON, or the envelope for a failed result.
 * @example
 * sendResult(res, await air.places('Lucknow'));
 */
export function sendResult<T>(res: Response, result: Result<T>): void {
  if (result.ok) res.json(result.value);
  else sendError(res, result.error);
}

/**
 * Aborts when the connection closes before the response ended. It listens on the RESPONSE: the
 * request's `close` fires once the body is read, which would abort every call.
 * @example
 * await explains.explain(body, abortOnClose(res));
 */
export function abortOnClose(res: Response): AbortSignal {
  const controller = new AbortController();
  // A client that left gets no further model attempts.
  res.on('close', () => {
    if (!res.writableEnded) controller.abort();
  });
  return controller.signal;
}
