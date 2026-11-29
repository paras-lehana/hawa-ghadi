/**
 * Responsibility: a page chunk that failed to load causes one reload, never a loop, and nothing at
 * all when the browser blocks storage. Boundary: the pure decision with a fake clock and storage.
 */
import { describe, expect, it, vi } from 'vitest';
import { reloadOnceAfterChunkError } from '../../lib/chunk-recovery';

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => {
      items.set(key, value);
    },
  };
}

describe('reloadOnceAfterChunkError', () => {
  it('reloads once, not again within a minute, and again after it', () => {
    let now = 1_000_000;
    const reload = vi.fn();
    const deps = { now: () => now, storage: memoryStorage(), reload };
    expect(reloadOnceAfterChunkError(deps)).toBe(true);
    now += 30_000;
    expect(reloadOnceAfterChunkError(deps)).toBe(false);
    now += 31_000;
    expect(reloadOnceAfterChunkError(deps)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('does not reload when storage is blocked, so it can never loop', () => {
    const reload = vi.fn();
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
    };
    expect(reloadOnceAfterChunkError({ now: () => 0, storage: blocked, reload })).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });
});
