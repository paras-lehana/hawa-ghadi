/**
 * Last-resort error handler (registered last).
 *
 * Responsibility: map body-parser failures (oversize, malformed JSON) to their envelope and
 * anything unexpected to a generic 500. Boundary: stack traces stay in the server log.
 */
import { type AppError, appError } from '@hawa-ghadi/core';
import type { ErrorRequestHandler } from 'express';
import { sendError } from '../http/respond.js';
import type { Logger } from '../logger.js';

/** The `type` tag body-parser puts on its errors (body-parser README, "Errors"). */
function toAppError(error: unknown): AppError {
  const type = typeof error === 'object' && error !== null && 'type' in error ? error.type : '';
  if (type === 'entity.too.large') return appError('PAYLOAD_TOO_LARGE');
  if (type === 'entity.parse.failed') {
    return appError('VALIDATION_FAILED', 'The request body is not valid JSON.');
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
