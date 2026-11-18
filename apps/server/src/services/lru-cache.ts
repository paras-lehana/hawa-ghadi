/**
 * Small LRU cache with time-to-live.
 *
 * Responsibility: remember recent results — model answers keyed by a hash of redacted input, air
 * series by forecast cell, place searches by query — so a repeat costs no quota or upstream call.
 * Boundary: in-memory, per instance; the clock is injected so expiry is testable.
 */

export interface LruCache<V> {
  get(key: string): V | undefined;
  /** Stores `value`; `ttlMs` overrides the cache's default lifetime for this entry. */
  set(key: string, value: V, ttlMs?: number): void;
  readonly size: number;
}

/**
 * An LRU cache. A `Map` iterates in insertion order, so re-inserting on read keeps the least
 * recently used entry first — the one evicted when full.
 * @example
 * const cache = createLruCache<string>({ maxEntries: 50, ttlMs: 1_800_000, now: Date.now });
 */
export function createLruCache<V>(options: {
  readonly maxEntries: number;
  readonly ttlMs: number;
  readonly now: () => number;
}): LruCache<V> {
  const { maxEntries, ttlMs, now } = options;
  const entries = new Map<string, { readonly value: V; readonly expiresAt: number }>();
  return {
    get(key) {
      const entry = entries.get(key);
      entries.delete(key);
      if (entry === undefined || entry.expiresAt <= now()) return undefined;
      entries.set(key, entry);
      return entry.value;
    },
    set(key, value, entryTtlMs = ttlMs) {
      entries.delete(key);
      entries.set(key, { value, expiresAt: now() + entryTtlMs });
      for (const oldest of entries.keys()) {
        if (entries.size <= maxEntries) break;
        entries.delete(oldest);
      }
    },
    get size() {
      return entries.size;
    },
  };
}
