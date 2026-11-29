/**
 * The launch media: the MEDIA_DIR folder (the demo video, the reel, their posters and captions),
 * served read-only at /media.
 *
 * Responsibility: byte ranges so a player can seek, a day of caching, no directory index and no
 * dotfiles; whatever the folder does not have falls through to the caller's 404 envelope.
 * Boundary: reads only inside the folder (send refuses a path that climbs out of it) and is
 * mounted before the web app's fallback, so a media address never answers with the page.
 */
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';

/** Where the folder is mounted; the web app's fallback leaves these addresses alone. */
export const MEDIA_ROUTE = '/media';
/** A day: a re-rendered cut keeps its name, so it reaches every viewer within a day. */
const MEDIA_CACHE = 'public, max-age=86400';
/** What send raises once it has found the file: a failed precondition, a range past the end. */
const SEND_FILE_STATUSES: ReadonlySet<number> = new Set([412, 416]);

/**
 * Answers send's 412 or 416 with that status (a 416 keeps the Content-Range send set with the
 * file's size), where the app's error handler would call any 4xx an unreadable request body.
 * Neither is the file, so no cache may keep it.
 */
const keepSendStatus: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  const status =
    typeof error === 'object' && error !== null && 'status' in error ? error.status : 0;
  if (typeof status !== 'number' || !SEND_FILE_STATUSES.has(status)) {
    next(error);
    return;
  }
  res.removeHeader('Cache-Control');
  res.status(status).end();
};

/**
 * The handlers for MEDIA_ROUTE: none when MEDIA_DIR is unset, so the caller's 404 answers every
 * media address; otherwise the folder, read-only, falling through to that 404 for anything else.
 * @example
 * app.use(MEDIA_ROUTE, ...mediaHandlers(config.mediaDir), notFound);
 */
export function mediaHandlers(
  mediaDir: string | undefined,
): Array<RequestHandler | ErrorRequestHandler> {
  if (mediaDir === undefined) return [];
  const files = express.static(mediaDir, {
    index: false,
    redirect: false,
    dotfiles: 'deny',
    fallthrough: true,
    setHeaders: (res) => res.setHeader('Cache-Control', MEDIA_CACHE),
  });
  return [files, keepSendStatus];
}
