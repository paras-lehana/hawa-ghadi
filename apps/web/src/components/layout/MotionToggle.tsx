/**
 * Pause / resume decorative animation (WCAG 2.2.2).
 *
 * Responsibility: one control that stops the page's motion (the drifting haze, spinners) for
 * readers who find it distracting; reduced-motion users never see that motion at all. Boundary:
 * sets `data-motion` via lib/preferences.ts; base.css does the stopping.
 */
import { type ReactElement, useState } from 'react';
import { initialMotionPaused, setMotionPaused } from '../../lib/preferences';
import { Icon } from '../ui/Icon';

export const MOTION_TOGGLE_LABEL = 'Pause animations';

export function MotionToggle(): ReactElement {
  const [paused, setPaused] = useState<boolean>(initialMotionPaused);
  function toggle(): void {
    setPaused(!paused);
    setMotionPaused(!paused, true);
  }
  return (
    <button
      type="button"
      className="icon-button"
      aria-pressed={paused}
      title={MOTION_TOGGLE_LABEL}
      onClick={toggle}
    >
      <Icon name={paused ? 'play' : 'pause'} />
      <span className="visually-hidden">{MOTION_TOGGLE_LABEL}</span>
    </button>
  );
}
