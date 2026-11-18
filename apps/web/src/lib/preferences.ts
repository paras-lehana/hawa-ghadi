/**
 * Browser storage and the two display preferences (colour theme, decorative motion).
 *
 * Responsibility: guarded reads and writes for localStorage (preferences kept on this device) and
 * sessionStorage (the household, kept for this tab only), and the `data-theme` / `data-motion`
 * attributes on <html> the CSS keys off. Boundary: storage may be blocked (private mode), so every
 * access is wrapped; without a stored choice the theme follows the system (tokens.css uses
 * `light-dark()`) and motion stays on unless the system asks for less.
 */

export type Theme = 'light' | 'dark';
export type StorageArea = 'local' | 'session';

export const THEME_STORAGE_KEY = 'hawa-ghadi:theme';
export const MOTION_STORAGE_KEY = 'hawa-ghadi:motion';
const MOTION_PAUSED = 'paused';

function area(kind: StorageArea): Storage {
  return kind === 'local' ? window.localStorage : window.sessionStorage;
}

/**
 * A stored value; null when absent or when storage is blocked.
 * @example
 * readStored('local', THEME_STORAGE_KEY); // 'dark' after a reader chose dark
 */
export function readStored(kind: StorageArea, key: string): string | null {
  try {
    return area(kind).getItem(key);
  } catch {
    return null;
  }
}

/**
 * Stores a value; blocked storage only means it is forgotten sooner.
 * @example
 * writeStored('session', 'hawa-ghadi:household', code);
 */
export function writeStored(kind: StorageArea, key: string, value: string): void {
  try {
    area(kind).setItem(key, value);
  } catch {
    // Blocked storage: the choice still applies for this visit.
  }
}

/**
 * The stored theme, else the system's (light where matchMedia is missing).
 * @example
 * initialTheme(); // 'dark' on a phone in dark mode
 */
export function initialTheme(): Theme {
  const stored = readStored('local', THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') return stored;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * True when the reader paused decorative motion on an earlier visit.
 * @example
 * initialMotionPaused(); // false on a first visit
 */
export function initialMotionPaused(): boolean {
  return readStored('local', MOTION_STORAGE_KEY) === MOTION_PAUSED;
}

/**
 * Applies a theme to <html> and, when the reader chose it, remembers it.
 * @example
 * setTheme('dark', true);
 */
export function setTheme(theme: Theme, remember: boolean): void {
  document.documentElement.dataset['theme'] = theme;
  if (remember) writeStored('local', THEME_STORAGE_KEY, theme);
}

/**
 * Sets or clears `data-motion="paused"` (base.css stops every animation) and, when chosen, remembers it.
 * @example
 * setMotionPaused(true, true);
 */
export function setMotionPaused(paused: boolean, remember: boolean): void {
  if (paused) document.documentElement.dataset['motion'] = MOTION_PAUSED;
  else delete document.documentElement.dataset['motion'];
  if (remember) writeStored('local', MOTION_STORAGE_KEY, paused ? MOTION_PAUSED : 'playing');
}

/**
 * Applies both stored choices before the first render, so there is no flash of the wrong theme.
 * @example
 * applyStoredPreferences();
 */
export function applyStoredPreferences(): void {
  setTheme(initialTheme(), false);
  setMotionPaused(initialMotionPaused(), false);
}
