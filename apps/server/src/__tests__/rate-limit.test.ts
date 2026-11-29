/**
 * Tests for middleware/rate-limit.ts: the real limiter in a bare Express app on a fake clock.
 */
import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../middleware/rate-limit.js';
import { MINUTE_MS } from '../time.js';
import { createFakeClock } from './helpers.js';

describe('rate limiter', () => {
  it('forgets idle buckets after a window without changing behaviour', async () => {
    const clock = createFakeClock();
    const app = express();
    app.use(createRateLimiter({ perMinute: 1, now: clock.now, keyOf: () => 'one' }));
    app.get('/', (_req, res) => {
      res.send('ok');
    });
    expect((await request(app).get('/')).status).toBe(200);
    expect((await request(app).get('/')).status).toBe(429);
    clock.advance(2 * MINUTE_MS);
    expect((await request(app).get('/')).status).toBe(200);
  });

  it('tracks at most maxBuckets clients: a new one waits for the sweep, known ones carry on', async () => {
    const clock = createFakeClock();
    const app = express();
    app.use(
      createRateLimiter({
        perMinute: 5,
        now: clock.now,
        keyOf: (req) => req.get('x-client') ?? 'none',
        maxBuckets: 2,
      }),
    );
    app.get('/', (_req, res) => {
      res.send('ok');
    });
    const as = (client: string) => request(app).get('/').set('x-client', client);
    expect([(await as('a')).status, (await as('b')).status]).toEqual([200, 200]);
    const refused = await as('c');
    expect([refused.status, refused.headers['retry-after']]).toEqual([429, '60']);
    expect((await as('a')).status).toBe(200);
    clock.advance(MINUTE_MS);
    expect((await as('c')).status).toBe(200);
  });
});
