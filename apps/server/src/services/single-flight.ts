/**
 * Single flight: concurrent requests for one key share one in-flight load, so a burst of families
 * asking for the same forecast cell, grid or map tile makes one upstream call.
 */

/** Runs `load` for `key` unless a load for it is already running, whose promise is shared. */
export type SingleFlight<V> = (key: string, load: () => Promise<V>) => Promise<V>;

/**
 * A single-flight runner; a key is free again once its load settles.
 * @example
 * const once = createSingleFlight<number>();
 * await Promise.all([once('a', load), once('a', load)]); // `load` ran once
 */
export function createSingleFlight<V>(): SingleFlight<V> {
  const running = new Map<string, Promise<V>>();
  return (key, load) => {
    const shared = running.get(key) ?? load().finally(() => running.delete(key));
    running.set(key, shared);
    return shared;
  };
}
