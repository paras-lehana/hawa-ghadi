/**
 * Tests for services/lru-cache.ts on a fake clock.
 */
import { describe, expect, it } from 'vitest';
import { createLruCache } from '../services/lru-cache.js';
import { createFakeClock } from './helpers.js';

describe('LRU cache', () => {
  it('expires entries, honours a per-entry TTL and evicts the least recently used', () => {
    const clock = createFakeClock();
    const cache = createLruCache<number>({ maxEntries: 2, ttlMs: 100, now: clock.now });
    cache.set('a', 1);
    cache.set('b', 2, 10);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3);
    expect([cache.get('b'), cache.get('a'), cache.size]).toEqual([undefined, 1, 2]);
    clock.advance(100);
    expect([cache.get('a'), cache.get('missing')]).toEqual([undefined, undefined]);
  });
});
