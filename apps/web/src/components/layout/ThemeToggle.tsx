/**
 * Light / dark theme switch.
 *
 * Responsibility: a pressed-state toggle for the night theme that applies and remembers the
 * choice. Boundary: storage and the <html> attribute live in lib/preferences.ts; without a
 * stored choice the system setting decides.
 */
import { type ReactElement, useState } from 'react';
import { type Theme, initialTheme, setTheme } from '../../lib/preferences';
import { Icon } from '../ui/Icon';

export const THEME_TOGGLE_LABEL = 'Dark theme';

export function ThemeToggle(): ReactElement {
  const [theme, setShown] = useState<Theme>(initialTheme);
  function toggle(): void {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setShown(next);
    setTheme(next, true);
  }
  return (
    <button
      type="button"
      className="icon-button"
      aria-pressed={theme === 'dark'}
      title={THEME_TOGGLE_LABEL}
      onClick={toggle}
    >
      <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
      <span className="visually-hidden">{THEME_TOGGLE_LABEL}</span>
    </button>
  );
}
