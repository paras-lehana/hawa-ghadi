/**
 * Responsibility: the model-backed routes refuse requests another site started (403) and bodies
 * that are not JSON (415) before any parsing or model call, map body-parser's other failures to
 * their envelope instead of a 500, and still serve the app's own pages, scripts and tests.
 * Boundary: supertest against the real app with a scripted model that counts its calls.
 */
import { DEFAULT_MESSAGE_BY_CODE } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { isCrossSite } from '../middleware/request-origin.js';
import { TODAY, household, makeApp, replyWith } from './helpers.js';

const HOST = 'hawaghadi.lehana.in';
const askBody = {
  household: household(),
  today: TODAY,
  question: 'When is the cleanest hour?',
  history: [],
};

describe('isCrossSite', () => {
  it.each([
    ['cross-site', undefined, true],
    ['same-site', undefined, true],
    ['same-origin', undefined, false],
    ['none', undefined, false],
    [undefined, `https://${HOST}`, false],
    [undefined, 'https://evil.example', true],
    [undefined, 'not a url', true],
    [undefined, undefined, false],
  ])('Sec-Fetch-Site %s with Origin %s is cross-site: %s', (fetchSite, origin, expected) => {
    expect(isCrossSite({ fetchSite, origin, host: HOST })).toBe(expected);
  });
});

describe('POST /api/ai/* guards', () => {
  it('refuses a request another site started with 403, before the model is called', async () => {
    const { app, calls } = makeApp({ script: replyWith({ kind: 'answer', answer: 'x' }) });
    const byFetchSite = await request(app)
      .post('/api/ai/ask')
      .set('Sec-Fetch-Site', 'cross-site')
      .send(askBody);
    const byOrigin = await request(app)
      .post('/api/ai/ask')
      .set('Origin', 'https://evil.example')
      .send(askBody);
    for (const res of [byFetchSite, byOrigin]) {
      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        error: { code: 'FORBIDDEN', message: DEFAULT_MESSAGE_BY_CODE.FORBIDDEN },
      });
    }
    expect(calls).toHaveLength(0);
  });

  it("serves the app's own pages and header-less clients as before", async () => {
    const { app } = makeApp();
    const own = await request(app)
      .post('/api/ai/ask')
      .set('Sec-Fetch-Site', 'same-origin')
      .send(askBody);
    const script = await request(app).post('/api/ai/ask').send(askBody);
    expect([own.status, script.status]).toEqual([200, 200]);
  });

  it('refuses a body that is not JSON with 415', async () => {
    const res = await request(makeApp().app)
      .post('/api/ai/ask')
      .set('Content-Type', 'text/plain')
      .send(JSON.stringify(askBody));
    expect(res.status).toBe(415);
    expect(res.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
  });

  it('maps an unsupported charset or encoding to its envelope instead of a 500', async () => {
    const { app, logs } = makeApp();
    const charset = await request(app)
      .post('/api/ai/ask')
      .set('Content-Type', 'application/json; charset=latin9')
      .send('{}');
    const encoding = await request(app)
      .post('/api/ai/ask')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'x-unknown')
      .send('{}');
    expect([charset.status, encoding.status]).toEqual([415, 415]);
    expect(charset.body.error.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    expect(logs.some((line) => line.includes('unhandled error'))).toBe(false);
  });
});
