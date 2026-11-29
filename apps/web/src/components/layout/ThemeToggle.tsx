/**
 * The header's dark theme switch; with no stored choice the system setting decides. Where the
 * browser has view transitions and motion is welcome, the page cross-fades into the new theme;
 * otherwise it switches at once.
 */
import { type ReactElement, useState } from 'react';
import { flushSync } from 'react-dom';
import { chooseTheme, initialTheme } from '../../lib/preferences';
import { IconToggle } from '../ui/IconToggle';

/** True unless the system asks for reduced motion or the reader paused animations. */
function motionWelcome(): boolean {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  return !reduced && document.documentElement.dataset['motion'] !== 'paused';
}

export function ThemeToggle(): ReactElement {
  const [theme, setTheme] = useState(initialTheme);
  const dark = theme === 'dark';

  function toggle(): void {
    const next = dark ? 'light' : 'dark';
    // The icon must change inside the transition too, so the new picture is complete.
    const apply = (): void => {
      flushSync(() => setTheme(next));
      chooseTheme(next);
    };
    if ('startViewTransition' in document && motionWelcome()) document.startViewTransition(apply);
    else apply();
  }

  return (
    <IconToggle label="Dark theme" icon={dark ? 'moon' : 'sun'} pressed={dark} onToggle={toggle} />
  );
}
