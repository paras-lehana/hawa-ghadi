/**
 * Tests for the short links: each answers a temporary redirect to its post, with or without a trailing
 * slash, and nothing else on the site changes.
 */
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { SHORT_LINKS } from '../short-links.js';
import { makeApp } from './helpers.js';

describe('short links', () => {
  it.each(Object.entries(SHORT_LINKS))('redirects %s to its post', async (path, target) => {
    const { app } = makeApp();
    for (const address of [path, `${path}/`]) {
      const res = await request(app).get(address);
      expect(res.status).toBe(302);
      expect(res.headers['location']).toBe(target);
    }
  });

  it('leaves other addresses alone', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/demo-posts');
    expect(res.status).not.toBe(302);
  });
});
