/**
 * Whether the map should keep still: the reader's motion preference, as the map reads it.
 *
 * Responsibility: one answer from the system's reduced-motion setting and the header's pause
 * control, read when a map is made. Boundary: reads only; preferences.ts keeps the pause choice.
 */
import { initialMotionPaused } from '../preferences';

/**
 * True when the map must not animate: the system asks for reduced motion, or the reader paused
 * animations with the header's control.
 * @example
 * prefersReducedMotion(); // true on a phone set to reduce motion
 */
export function prefersReducedMotion(): boolean {
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
  return reduced || initialMotionPaused();
}
