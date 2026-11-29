/**
 * Tests for the server-clock check on a request's `today` and the India-only refusal of AI jobs.
 *
 * Responsibility: prove a caller cannot choose its own "today" (more than a day from India's date)
 * and cannot ask for a plan for a place outside India. Boundary: pure calls for the date table,
 * supertest against buildApp (fake clock, offline model) for the routes; the response copy is fixed
 * and never echoes the input.
 */
import { addDaysIso } from '@hawa-ghadi/core';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { OUTSIDE_INDIA_MESSAGE } from '../air/air-service.js';
import { TODAY_MISMATCH_MESSAGE, contradictsServerToday } from '../middleware/server-today.js';
import { CLOCK_START_MS, TODAY, household, makeApp } from './helpers.js';

/** 01:30 IST on 19 Nov 2026: India is already on the 19th while UTC is still on the 18th. */
const SMALL_HOURS_IST_MS = Date.UTC(2026, 10, 18, 20, 0);

describe('contradictsServerToday', () => {
  it.each([
    ['India’s date', '2026-11-19', true],
    ['the previous UTC date (a browser west of India)', '2026-11-18', true],
    ['tomorrow (a browser east of India)', '2026-11-20', true],
    ['two days ahead', '2026-11-21', false],
    ['two days back', '2026-11-17', false],
    ['a far year', '2031-01-01', false],
    ['a malformed date, left to the schema', 'tomorrow', true],
  ])('%s: %s plausible: %s', (_label, today, plausible) => {
    expect(contradictsServerToday(today, SMALL_HOURS_IST_MS)).toBe(!plausible);
  });
});

describe('POST /api/ai routes check the server clock', () => {
  const body = (today: string) => ({ household: household(), day: 'today', today });

  it.each([addDaysIso(TODAY, -1), TODAY, addDaysIso(TODAY, 1)])('accepts %s', async (today) => {
    const res = await request(makeApp().app).post('/api/ai/explain').send(body(today));
    expect(res.status).toBe(200);
  });

  it.each(['2031-01-01', addDaysIso(TODAY, 2), addDaysIso(TODAY, -2)])(
    'refuses %s with fixed copy that does not echo it',
    async (today) => {
      const { app, calls, urls } = makeApp({ clockStart: CLOCK_START_MS });
      const res = await request(app).post('/api/ai/explain').send(body(today));
      expect([res.status, res.body.error.code, res.body.error.message]).toEqual([
        400,
        'VALIDATION_FAILED',
        TODAY_MISMATCH_MESSAGE,
      ]);
      expect(res.text).not.toContain(today);
      expect([calls.length, urls.length]).toEqual([0, 0]);
    },
  );

  it('applies to ask too, and leaves a malformed date to the schema', async () => {
    const { app } = makeApp();
    const ask = { household: household(), question: 'Is it safe?', history: [] };
    const stale = await request(app)
      .post('/api/ai/ask')
      .send({ ...ask, today: '2031-01-01' });
    expect(stale.body.error.message).toBe(TODAY_MISMATCH_MESSAGE);
    const malformed = await request(app)
      .post('/api/ai/ask')
      .send({ ...ask, today: 'tomorrow' });
    expect([malformed.status, malformed.body.error.message]).toEqual([
      400,
      expect.stringContaining('today'),
    ]);
    expect(malformed.body.error.message).not.toBe(TODAY_MISMATCH_MESSAGE);
  });
});

describe('POST /api/ai routes are India only', () => {
  const london = {
    ...household(),
    place: { name: 'London', countryCode: 'GB', lat: 51.5, lon: -0.12 },
  };

  it.each([
    ['explain', { household: london, day: 'today', today: TODAY }],
    ['ask', { household: london, today: TODAY, question: 'Is it safe to walk?', history: [] }],
  ])(
    'refuses a plan for a place outside India on %s, without any forecast call',
    async (job, send) => {
      const { app, urls } = makeApp();
      const res = await request(app).post(`/api/ai/${job}`).send(send);
      expect([res.status, res.body.error.message]).toEqual([400, OUTSIDE_INDIA_MESSAGE]);
      expect(urls).toHaveLength(0);
    },
  );
});
