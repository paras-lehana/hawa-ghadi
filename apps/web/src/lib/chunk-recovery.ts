/**
 * Recovery when a lazily loaded page script or stylesheet fails to arrive (a network blip, or a
 * release that replaced the hashed files under an open tab).
 *
 * Responsibility: reload the page once, so the browser fetches the current files instead of
 * leaving a blank page; a second failure within a minute is not retried, so a broken network can
 * never loop. Boundary: decides and records; the caller supplies the clock, storage and reload.
 */

/** Session key holding the time of the last recovery reload. */
const RELOAD_KEY = 'hawa-ghadi:chunk-reload-at';
/** A failure again within this window is a real outage, not a blip: do not reload again. */
const RETRY_WINDOW_MS = 60_000;

export interface ReloadDeps {
  readonly now: () => number;
  readonly storage: Pick<Storage, 'getItem' | 'setItem'>;
  readonly reload: () => void;
}

/**
 * Reloads once per minute at most; true when it reloaded (the caller then suppresses the error).
 * @example
 * reloadOnceAfterChunkError({ now: Date.now, storage: sessionStorage, reload: () => location.reload() }); // true
 */
export function reloadOnceAfterChunkError(deps: ReloadDeps): boolean {
  try {
    const last = Number(deps.storage.getItem(RELOAD_KEY) ?? 0);
    if (deps.now() - last < RETRY_WINDOW_MS) return false;
    deps.storage.setItem(RELOAD_KEY, String(deps.now()));
  } catch {
    // Storage blocked (private mode): without a record a reload could loop, so do not reload.
    return false;
  }
  deps.reload();
  return true;
}
