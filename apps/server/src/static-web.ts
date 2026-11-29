/**
 * Static web serving: the built SPA on the same origin as the API.
 *
 * Responsibility: cache fingerprinted assets for good, revalidate index.html every time so a
 * deploy takes effect at once, and answer every client route with index.html. Boundary: never
 * handles /api or /media paths; without a web build no fallback is registered, so navigations get
 * the 404 envelope.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import express, { type Express } from 'express';
import { MEDIA_ROUTE } from './static-media.js';

/** One year: Vite fingerprints /assets/* names, so their content never changes. */
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
/**
 * Revalidate every time, so a new deploy's shell (and asset names) is picked up; no-transform so
 * no proxy rewrites the page (Cloudflare would inject an analytics script the CSP then blocks).
 */
const NO_CACHE = 'no-cache, no-transform';
/** Addresses with their own 404 envelope: a missing file there is never answered with the page. */
const NOT_PAGES = ['/api', MEDIA_ROUTE] as const;

/**
 * Mounts static serving and the SPA fallback for `webDistDir`.
 * @example
 * registerStaticWeb(app, config.webDistDir);
 */
export function registerStaticWeb(app: Express, webDistDir: string): void {
  const assets = `${sep}assets${sep}`;
  app.use(
    express.static(webDistDir, {
      index: false,
      setHeaders: (res, path) =>
        res.setHeader('Cache-Control', path.includes(assets) ? IMMUTABLE_CACHE : NO_CACHE),
    }),
  );
  const indexPath = join(webDistDir, 'index.html');
  // Startup only: the image ships the web build and every deploy restarts the server.
  if (!existsSync(indexPath)) return;
  const html = readFileSync(indexPath);
  // Weak: compression may gzip the body, and gzip and identity bytes differ.
  const etag = `W/"${createHash('sha256').update(html).digest('base64url')}"`;
  app.use((req, res, next) => {
    const notPage = NOT_PAGES.some((prefix) => req.path.startsWith(prefix));
    if ((req.method !== 'GET' && req.method !== 'HEAD') || notPage) {
      next();
      return;
    }
    // Served from memory with a preset ETag, so a navigation costs no filesystem
    // call and a matching If-None-Match gets an empty 304.
    res.setHeader('Cache-Control', NO_CACHE);
    res.setHeader('ETag', etag);
    res.type('html').send(html);
  });
}
