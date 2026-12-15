/**
 * Tests for services/gated-genai.ts: the concurrency gate on its own, and on a model client.
 */
import { appError, err, ok } from '@hawa-ghadi/core';
import { describe, expect, it } from 'vitest';
import { createConcurrencyGate, gateModelCalls } from '../services/gated-genai.js';
import type { TransportReply } from '../services/genai-client.js';
import { answerRequest, makeClient } from './helpers.js';

describe('concurrency gate', () => {
  it('rejects beyond the cap and frees the slot when a task fails', async () => {
    const gate = createConcurrencyGate(1);
    let release = (): void => undefined;
    const held = gate.run(
      () =>
        new Promise<number>((resolve) => {
          release = () => resolve(1);
        }),
    );
    const rejected = await gate.run(() => Promise.resolve(2));
    expect(rejected.ok ? 'ok' : rejected.error.code).toBe('RATE_LIMITED');
    release();
    expect(await held).toEqual(ok(1));
    await expect(gate.run(() => Promise.reject(new Error('boom')))).rejects.toThrow('boom');
    // A task's own failure is its value, kept apart from the gate's refusal.
    const failed = err(appError('INTERNAL'));
    expect(await gate.run(() => Promise.resolve(failed))).toEqual(ok(failed));
    expect(gate.inFlight).toBe(0);
  });

  it('lets a short line wait for the next free slot and refuses past the line or the wait', async () => {
    const gate = createConcurrencyGate(1, { maxWaiting: 1, waitMs: 50 });
    let release = (): void => undefined;
    const held = gate.run(
      () =>
        new Promise<string>((resolve) => {
          release = () => resolve('first');
        }),
    );
    const waiting = gate.run(() => Promise.resolve('second'));
    const pastTheLine = await gate.run(() => Promise.resolve('third'));
    expect(pastTheLine.ok ? 'ok' : pastTheLine.error.code).toBe('RATE_LIMITED');
    release();
    expect([await held, await waiting]).toEqual([ok('first'), ok('second')]);
    expect(gate.inFlight).toBe(0);
    let never = (): void => undefined;
    const stuck = gate.run(
      () =>
        new Promise<string>((resolve) => {
          never = () => resolve('stuck');
        }),
    );
    const timedOut = await gate.run(() => Promise.resolve('late'));
    expect(timedOut.ok ? 'ok' : timedOut.error.code).toBe('RATE_LIMITED');
    never();
    expect(await stuck).toEqual(ok('stuck'));
    expect(gate.inFlight).toBe(0);
  });

  it('holds a slot only while the model works and answers a full gate with upstream_error', async () => {
    const releases: (() => void)[] = [];
    const slowModel = () =>
      new Promise<TransportReply>((resolve) =>
        releases.push(() => resolve(ok('{"answer":"late"}'))),
      );
    const gate = createConcurrencyGate(1);
    const gated = gateModelCalls(makeClient(slowModel), gate);
    const first = gated.generateJson(answerRequest);
    const busy = await gated.generateJson(answerRequest);
    expect(busy.ok ? 'ok' : [busy.error.code, busy.error.reason]).toEqual([
      'RATE_LIMITED',
      'upstream_error',
    ]);
    expect(gate.inFlight).toBe(1);
    releases.forEach((release) => release());
    expect((await first).ok).toBe(true);
    expect(gate.inFlight).toBe(0);
  });
});
