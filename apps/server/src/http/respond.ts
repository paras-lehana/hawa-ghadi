/**
 * Response helpers: the single place an `AppError` becomes an HTTP response, as the
 * `{ error: PublicError }` envelope with the status from core's one table (`internalHint` never
 * leaves the process), the JSON and PNG senders, and an AbortSignal that fires when the client
 * leaves early.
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
 * Sends a PNG that any cache may keep for `maxAgeSeconds`, or the envelope for a failed result.
 * @example
 * sendPng(res, await heatmap.tile({ z: 10, x: 730, y: 420 }), TILE_TTL_SECONDS);
 */
export function sendPng(res: Response, result: Result<Buffer>, maxAgeSeconds: number): void {
  if (!result.ok) {
    sendError(res, result.error);
    return;
  }
  // A map tile carries no family data, so it may be cached publicly (the API's default is no-store).
  res.setHeader('Cache-Control', `public, max-age=${maxAgeSeconds}`);
  res.type('png').send(result.value);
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
