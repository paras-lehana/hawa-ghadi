/**
 * The header's control that pauses decorative animation, such as the drifting haze (WCAG 2.2.2).
 * Readers who ask their system for reduced motion never see that motion at all.
 */
import { type ReactElement, useState } from 'react';
import { chooseMotionPaused, initialMotionPaused } from '../../lib/preferences';
import { IconToggle } from '../ui/IconToggle';

export function MotionToggle(): ReactElement {
  const [paused, setPaused] = useState(initialMotionPaused);

  function toggle(): void {
    const next = !paused;
    setPaused(next);
    chooseMotionPaused(next);
  }

  return (
    <IconToggle
      label="Pause animations"
      icon={paused ? 'play' : 'pause'}
      pressed={paused}
      onToggle={toggle}
    />
  );
}
