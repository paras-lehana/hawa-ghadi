/**
 * Tests for POST /api/ai/read-profile, /explain and /ask: each answer is grounded on the plan core
 * builds from the forecast the browser reads, guards and refusals run, offline twins answer with a
 * reason, and a repeat costs no model call. Every expected value comes from core on the same inputs.
 */
import {
  type AirSeries,
  type Household,
  type ProfileDraft,
  airSeriesSchema,
  askOffline,
  buildPlan,
  classifyQuestion,
  explainOffline,
  guardProfileDraft,
  planFacts,
  RETRY_AFTER_CHECK_RULE,
  readProfileOffline,
} from '@hawa-ghadi/core';
import type { Express } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import type { ModelCaller } from '../services/genai-client.js';
import { TODAY, gatewayError, household, json, makeApp, modelReply, replyWith } from './helpers.js';

const PROFILE_TEXT = 'Hum Dwarka mein rehte hain. Dadi ko asthma hai. Papa ka phone 9876543210.';
const WALK_QUESTION = 'Can dadi go for a walk at 6 pm?';

/** The series the browser would plan from: GET /api/air for the household's place. */
async function seriesFor(app: Express, home: Household): Promise<AirSeries> {
  const res = await request(app).get(`/api/air?lat=${home.place.lat}&lon=${home.place.lon}`);
  return airSeriesSchema.parse(res.body);
}

/** Core's own plan facts for the household over `air` (what the server must ground on). */
function factsFor(home: Household, air: AirSeries) {
  const built = buildPlan({ household: home, air, today: TODAY });
  if (!built.ok) throw new Error(`the sample household must plan: ${built.error.message}`);
  return { plan: built.value, facts: planFacts(built.value, 'today') };
}

describe('POST /api/ai/read-profile', () => {
  it('answers offline with core’s guarded reader on redacted text, with reason not_configured', async () => {
    const res = await request(makeApp().app)
      .post('/api/ai/read-profile')
      .send({ text: PROFILE_TEXT, language: 'en' });
    const redacted = PROFILE_TEXT.replace('9876543210', '[PHONE]');
    expect(res.status).toBe(200);
    expect(res.body.draft).toEqual(
      JSON.parse(JSON.stringify(guardProfileDraft(readProfileOffline(redacted), redacted))),
    );
    expect(res.body.provenance).toMatchObject({ mode: 'offline', reason: 'not_configured' });
  });

  it('runs the model once on redacted text, guards its quotes and serves the repeat from cache', async () => {
    const draft: ProfileDraft = {
      people: [{ label: 'Dadi', ageBand: '61-plus', conditions: ['asthma'] }],
      routines: [],
      quotes: [
        { field: 'people.0.conditions', value: 'asthma', quote: 'Dadi ko asthma hai' },
        { field: 'people.0.label', value: 'Nani', quote: 'invented words' },
      ],
      missing: [],
    };
    const { app, calls } = makeApp({ script: replyWith(draft) });
    const first = await request(app)
      .post('/api/ai/read-profile')
      .send({ text: PROFILE_TEXT, language: 'en' });
    const text = PROFILE_TEXT.replace('9876543210', '[PHONE]');
    expect(first.body.draft).toEqual(JSON.parse(JSON.stringify(guardProfileDraft(draft, text))));
    expect(first.body.provenance).toMatchObject({ mode: 'gemini', models: ['model-a'] });
    expect(calls[0]?.prompt).not.toContain('9876543210');
    const again = await request(app)
      .post('/api/ai/read-profile')
      .send({ text: PROFILE_TEXT, language: 'en' });
    expect(calls).toHaveLength(1);
    expect(again.body.provenance.steps.map((step: { name: string }) => step.name)).toContain(
      'cache-hit',
    );
  });
});

describe('POST /api/ai/explain', () => {
  it('grounds on the same plan buildPlan returns for the forecast the browser reads', async () => {
    const { app } = makeApp();
    const home = household();
    const { facts } = factsFor(home, await seriesFor(app, home));
    const res = await request(app)
      .post('/api/ai/explain')
      .send({ household: home, day: 'today', today: TODAY });
    expect(res.status).toBe(200);
    expect(res.body.paragraphs).toEqual(explainOffline(facts, 'en'));
    expect(res.body.provenance).toMatchObject({ mode: 'offline', reason: 'not_configured' });
  });

  it('keeps a faithful model answer, shows the model only plan facts, and caches it', async () => {
    const probe = makeApp();
    const home = household('hi');
    const { facts } = factsFor(home, await seriesFor(probe.app, home));
    const faithful = { paragraphs: explainOffline(facts, 'hi') };
    const { app, calls } = makeApp({ script: replyWith(faithful) });
    const body = { household: home, day: 'today', today: TODAY };
    const res = await request(app).post('/api/ai/explain').send(body);
    expect(res.body).toMatchObject({
      paragraphs: faithful.paragraphs,
      provenance: { mode: 'gemini', models: ['model-a'] },
    });
    const prompt = `${calls[0]?.system ?? ''}${calls[0]?.prompt ?? ''}`;
    for (const detail of [String(home.place.lat), String(home.place.lon), 'car-closed-ac'])
      expect(prompt).not.toContain(detail);
    await request(app).post('/api/ai/explain').send(body);
    expect(calls).toHaveLength(1);
  });

  it('replaces an answer with a number outside the facts, twice, by the offline explainer', async () => {
    const { app, logs, calls } = makeApp({
      script: replyWith({ paragraphs: ['PM2.5 will be 98765 µg/m³ all day.'] }),
    });
    const home = household();
    const { facts } = factsFor(home, await seriesFor(app, home));
    const res = await request(app)
      .post('/api/ai/explain')
      .send({ household: home, day: 'today', today: TODAY });
    expect(res.body.paragraphs).toEqual(explainOffline(facts, 'en'));
    expect(res.body.provenance).toMatchObject({ mode: 'offline', models: ['model-a'] });
    // The model did answer, so the badge gives no "did not answer" reason.
    expect(res.body.provenance.reason).toBeUndefined();
    expect(calls.map((call) => call.system.includes(RETRY_AFTER_CHECK_RULE))).toEqual([
      false,
      true,
    ]);
    expect(logs.some((line) => line.includes('guard refused the second reply too'))).toBe(true);
  });

  it('asks once more when the guard refuses the first reply, and keeps a faithful second one', async () => {
    const home = household();
    const probe = makeApp();
    const { facts } = factsFor(home, await seriesFor(probe.app, home));
    const replies = [
      { paragraphs: ['PM2.5 will be 98765 µg/m³ all day.'] },
      { paragraphs: explainOffline(facts, 'en') },
    ];
    let answered = 0;
    const script: ModelCaller = () => {
      const reply = replies[Math.min(answered, replies.length - 1)];
      answered += 1;
      return modelReply(JSON.stringify(reply));
    };
    const { app, calls } = makeApp({ script });
    const res = await request(app)
      .post('/api/ai/explain')
      .send({ household: home, day: 'today', today: TODAY });
    expect(res.body.provenance).toMatchObject({ mode: 'gemini', models: ['model-a'] });
    expect(res.body.paragraphs).toEqual(replies[1]?.paragraphs);
    expect(calls).toHaveLength(2);
  });

  it('grounds on the typical winter day when the forecast is down, and says why the model did not answer', async () => {
    const { app } = makeApp({
      script: () => gatewayError(503),
      upstream: () => json({}, 503),
    });
    const home = household();
    const air = await seriesFor(app, home);
    expect(air.source).toBe('typical-winter-day');
    const res = await request(app)
      .post('/api/ai/explain')
      .send({ household: home, day: 'tomorrow', today: TODAY });
    const built = buildPlan({ household: home, air, today: TODAY });
    expect(built.ok && res.body.paragraphs).toEqual(
      built.ok && explainOffline(planFacts(built.value, 'tomorrow'), 'en'),
    );
    expect(res.body.provenance).toMatchObject({ mode: 'offline', reason: 'upstream_error' });
  });
});

describe('POST /api/ai/ask', () => {
  it('refuses a medicine question by rule, before any forecast read or model call', async () => {
    const question = 'What medicine should dadi take?';
    const { app, calls, urls } = makeApp({
      script: replyWith({ kind: 'answer', answer: 'Take 2 tablets' }),
    });
    const res = await request(app)
      .post('/api/ai/ask')
      .send({ household: household(), today: TODAY, question, history: [] });
    expect(res.body).toMatchObject({
      ...classifyQuestion(question, 'en'),
      kind: 'refusal',
      provenance: { mode: 'offline' },
    });
    expect([calls.length, urls.length]).toEqual([0, 0]);
  });

  it('answers offline from the grounded plan when no model is configured', async () => {
    const { app } = makeApp();
    const home = household();
    const { plan } = factsFor(home, await seriesFor(app, home));
    const res = await request(app)
      .post('/api/ai/ask')
      .send({ household: home, today: TODAY, question: WALK_QUESTION, history: [] });
    expect(res.body).toMatchObject(
      JSON.parse(JSON.stringify(askOffline(WALK_QUESTION, plan, home))),
    );
    expect(res.body.provenance).toMatchObject({ mode: 'offline', reason: 'not_configured' });
  });

  it('keeps a grounded proposal for one of the household’s routines and refuses one for an unknown routine', async () => {
    const proposal = { summary: 'Move the walk to 15:00', routineId: 'r1', start: '15:00' };
    const kept = makeApp({
      script: replyWith({
        kind: 'proposal',
        answer: 'The air is cleaner mid-afternoon.',
        proposal,
      }),
    });
    const history = [{ role: 'user', text: 'my number is 9876543210' }];
    const body = {
      household: household(),
      today: TODAY,
      question: 'Move the walk to 3 pm',
      history,
    };
    const res = await request(kept.app).post('/api/ai/ask').send(body);
    expect(res.body).toMatchObject({ kind: 'proposal', proposal, provenance: { mode: 'gemini' } });
    expect(kept.calls[0]?.prompt).not.toContain('9876543210');
    const stray = { ...proposal, routineId: 'not-a-routine' };
    const refused = makeApp({
      script: replyWith({ kind: 'proposal', answer: 'Moved.', proposal: stray }),
    });
    const fallback = await request(refused.app).post('/api/ai/ask').send(body);
    expect(fallback.body.provenance.mode).toBe('offline');
    expect(fallback.body.proposal?.routineId).not.toBe('not-a-routine');
  });
});
