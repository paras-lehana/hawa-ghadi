/**
 * Last-resort error handler (registered last).
 *
 * Responsibility: map body-parser failures (oversize, malformed JSON, an unsupported charset or
 * encoding) to their envelope and anything unexpected to a generic 500. Boundary: stack traces
 * stay in the server log.
 */
import { type AppError, appError } from '@hawa-ghadi/core';
import type { ErrorRequestHandler } from 'express';
import { sendError } from '../http/respond.js';
import type { Logger } from '../logger.js';

const UNSUPPORTED_MEDIA_STATUS = 415;
const CLIENT_ERROR_STATUSES = { min: 400, max: 499 } as const;

/** The numeric status http-errors puts on body-parser failures, if any. */
function clientErrorStatus(error: unknown): number | undefined {
  const status =
    typeof error === 'object' && error !== null && 'status' in error ? error.status : 0;
  return typeof status === 'number' &&
    status >= CLIENT_ERROR_STATUSES.min &&
    status <= CLIENT_ERROR_STATUSES.max
    ? status
    : undefined;
}

/** The `type` tag body-parser puts on its errors (body-parser README, "Errors"). */
function toAppError(error: unknown): AppError {
  const type = typeof error === 'object' && error !== null && 'type' in error ? error.type : '';
  if (type === 'entity.too.large') return appError('PAYLOAD_TOO_LARGE');
  if (type === 'entity.parse.failed') {
    return appError('VALIDATION_FAILED', 'The request body is not valid JSON.');
  }
  const status = clientErrorStatus(error);
  if (status === UNSUPPORTED_MEDIA_STATUS) return appError('UNSUPPORTED_MEDIA_TYPE');
  if (status !== undefined) {
    return appError('VALIDATION_FAILED', 'The request body could not be read.');
  }
  return appError('INTERNAL', undefined, error instanceof Error ? error.message : 'non-error');
}

/**
 * Creates the Express error handler.
 * @example
 * app.use(createErrorHandler(logger));
 */
export function createErrorHandler(logger: Logger): ErrorRequestHandler {
  return (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const appErr = toAppError(error);
    if (appErr.code === 'INTERNAL') {
      logger.log('ERROR', 'unhandled error', { hint: appErr.internalHint ?? 'unknown' });
    }
    sendError(res, appErr);
  };
}
