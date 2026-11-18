/**
 * Static web serving — the built SPA on the same origin as the API.
 *
 * Responsibility: hashed assets with a year-long immutable cache, index.html with no-cache (so a
 * deploy takes effect at once), and index.html for every client route. Boundary: never handles
 * /api paths; without a web build no fallback is registered, so navigations get the 404 envelope.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import express, { type Express } from 'express';

/** One year: Vite fingerprints /assets/* names, so their content never changes. */
const IMMUTABLE_CACHE = 'public, max-age=31536000, immutable';
/** Revalidate every time, so a new deploy's shell (and asset names) is picked up. */
const NO_CACHE = 'no-cache';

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
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api')) {
      next();
      return;
    }
    // Efficiency: served from memory with a preset ETag, so a navigation costs no filesystem
    // call and a matching If-None-Match gets an empty 304.
    res.setHeader('Cache-Control', NO_CACHE);
    res.setHeader('ETag', etag);
    res.type('html').send(html);
  });
}
