/**
 * Tests for services/single-flight.ts: concurrent loads of one key share one call, other keys run
 * on their own, and a key is free again once its load settles, even after a failure.
 */
import { describe, expect, it } from 'vitest';
import { createSingleFlight } from '../services/single-flight.js';

describe('single flight', () => {
  it('shares one in-flight load per key and frees the key once it settles', async () => {
    const once = createSingleFlight<string>();
    let calls = 0;
    const load = (value: string) => () => {
      calls += 1;
      return Promise.resolve(value);
    };
    const first = await Promise.all([
      once('a', load('A')),
      once('a', load('B')),
      once('b', load('C')),
    ]);
    expect([first, calls]).toEqual([['A', 'A', 'C'], 2]);
    expect([await once('a', load('D')), calls]).toEqual(['D', 3]);
  });

  it('frees a key after a failed load, so the next request tries again', async () => {
    const once = createSingleFlight<string>();
    await expect(once('a', () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(await once('a', () => Promise.resolve('up'))).toBe('up');
  });
});
