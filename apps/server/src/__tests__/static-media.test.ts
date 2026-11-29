/**
 * Tests for the launch media at /media (static-media.ts) on the real app: a file with a day of
 * caching, a byte range so a player can seek, 416 for a range past the end, the 404 envelope (never
 * the web page) for anything the folder does not have or must not show, and nothing at all when
 * MEDIA_DIR is unset. Every app has a web build, so a fallback that swallowed /media would show.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { makeApp } from './helpers.js';
import { webBuild } from './web-build.js';

/** Ten bytes stand in for the video: the server never looks inside a file. */
const CLIP = Buffer.from('0123456789');
/** Written where /media must never reach: a dotfile inside the folder and a file beside it. */
const SECRET = 'MEDIA_SECRET=never-served';

/** A temporary MEDIA_DIR (the clip, a dotfile, a sub-folder) with a file just outside it. */
function mediaDir(): string {
  const root = mkdtempSync(join(tmpdir(), 'hawa-ghadi-media-'));
  const dir = join(root, 'media');
  mkdirSync(join(dir, 'cuts'), { recursive: true });
  writeFileSync(join(dir, 'hawa-ghadi-demo.mp4'), CLIP);
  writeFileSync(join(dir, '.env'), SECRET);
  writeFileSync(join(root, 'outside.txt'), SECRET);
  return dir;
}

function appWith(media: string | undefined): Express {
  return makeApp({ config: { mediaDir: media, webDistDir: webBuild().dir } }).app;
}

describe('the media folder', () => {
  it('serves a file whole, offering byte ranges, with a day of caching', async () => {
    const res = await request(appWith(mediaDir())).get('/media/hawa-ghadi-demo.mp4');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('video/mp4');
    expect(res.headers['accept-ranges']).toBe('bytes');
    expect(res.headers['cache-control']).toBe('public, max-age=86400');
    expect(res.body).toEqual(CLIP);
  });

  it('answers a Range request with 206 and only those bytes, so a player can seek', async () => {
    const res = await request(appWith(mediaDir()))
      .get('/media/hawa-ghadi-demo.mp4')
      .set('Range', 'bytes=4-7');
    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toBe('bytes 4-7/10');
    expect(res.body).toEqual(CLIP.subarray(4, 8));
  });

  it('answers a range past the end with 416 and the size, and lets no cache keep it', async () => {
    const res = await request(appWith(mediaDir()))
      .get('/media/hawa-ghadi-demo.mp4')
      .set('Range', 'bytes=20-30');
    expect(res.status).toBe(416);
    expect(res.headers['content-range']).toBe('bytes */10');
    expect(res.headers['cache-control']).toBeUndefined();
  });

  it.each([
    ['a missing file', '/media/hawa-ghadi-reel.mp4'],
    ['a dotfile', '/media/.env'],
    ['a folder', '/media/cuts'],
    ['the folder itself', '/media/'],
    ['a path out of the folder', '/media/..%2Foutside.txt'],
    ['a Windows path out of the folder', '/media/..%5Coutside.txt'],
  ])('answers %s with the 404 envelope, never the page or a file', async (_label, path) => {
    const res = await request(appWith(mediaDir())).get(path);
    expect([res.status, res.body.error?.code]).toEqual([404, 'NOT_FOUND']);
    expect(res.text).not.toContain(SECRET);
    expect(res.text).not.toContain('<!doctype html>');
  });

  it('reads only: a POST gets the 404 envelope', async () => {
    const res = await request(appWith(mediaDir())).post('/media/hawa-ghadi-demo.mp4');
    expect([res.status, res.body.error.code]).toEqual([404, 'NOT_FOUND']);
  });

  it('serves nothing when MEDIA_DIR is unset', async () => {
    const res = await request(appWith(undefined)).get('/media/hawa-ghadi-demo.mp4');
    expect([res.status, res.body.error.code]).toEqual([404, 'NOT_FOUND']);
    expect(res.headers['content-type']).toContain('application/json');
  });
});
