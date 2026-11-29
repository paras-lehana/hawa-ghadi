/**
 * The map keeps still when the system asks for reduced motion or the reader paused animations
 * in the header, and moves otherwise (jsdom has no matchMedia, so it is stubbed per test).
 */
import { describe, expect, it, vi } from 'vitest';
import { prefersReducedMotion } from '../../lib/map/motion';
import { MOTION_STORAGE_KEY } from '../../lib/preferences';

/** Makes matchMedia answer `matches` for every query. */
function stubReducedMotion(matches: boolean): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({ matches })),
  );
}

describe('prefersReducedMotion', () => {
  it('lets the map move by default', () => {
    stubReducedMotion(false);
    expect(prefersReducedMotion()).toBe(false);
  });

  it('keeps it still when the system asks for reduced motion', () => {
    stubReducedMotion(true);
    expect(prefersReducedMotion()).toBe(true);
  });

  it('keeps it still when the reader paused animations', () => {
    window.localStorage.setItem(MOTION_STORAGE_KEY, 'paused');
    expect(prefersReducedMotion()).toBe(true);
  });
});
