/** The header's dark theme switch; with no stored choice the system setting decides. */
import { type ReactElement, useState } from 'react';
import { chooseTheme, initialTheme } from '../../lib/preferences';
import { IconToggle } from '../ui/IconToggle';

export function ThemeToggle(): ReactElement {
  const [theme, setTheme] = useState(initialTheme);
  const dark = theme === 'dark';

  function toggle(): void {
    const next = dark ? 'light' : 'dark';
    setTheme(next);
    chooseTheme(next);
  }

  return (
    <IconToggle label="Dark theme" icon={dark ? 'moon' : 'sun'} pressed={dark} onToggle={toggle} />
  );
}
