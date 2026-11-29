/**
 * A temporary web build (index.html and one hashed asset) for the tests that check what the
 * server answers beside the page: static serving, the SPA fallback and the media folder.
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export interface WebBuild {
  readonly dir: string;
  /** The page every client route answers with. */
  readonly html: string;
}

/**
 * Writes a fresh build into a new temporary folder.
 * @example
 * const web = webBuild(); // web.dir/index.html, web.dir/assets/app-abc123.js
 */
export function webBuild(): WebBuild {
  const dir = mkdtempSync(join(tmpdir(), 'hawa-ghadi-web-'));
  mkdirSync(join(dir, 'assets'));
  writeFileSync(
    join(dir, 'index.html'),
    '<!doctype html><title>Hawa Ghadi</title><div id="root"></div>',
  );
  writeFileSync(join(dir, 'assets', 'app-abc123.js'), 'export {};');
  return { dir, html: readFileSync(join(dir, 'index.html'), 'utf8') };
}
