/**
 * What a page change does for keyboard and screen-reader users.
 *
 * Responsibility: after the router moves to another page, scroll to the top and focus the new
 * page's h1 (so a screen reader announces it and Tab continues from there), or, when the link
 * names a part of the page (`/about#sources`), scroll to and focus that part. Boundary: the first
 * load is left to the browser; a page that already put focus inside main keeps it; it renders
 * inside the layout's Suspense boundary, so it runs once a lazily loaded page is on screen. A
 * `#h=` share fragment is not a part of the page and is ignored.
 */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';

/** The main landmark's id (Layout renders it; the skip link points at it). */
export const MAIN_ID = 'main';

function focusTarget(main: HTMLElement, hash: string): HTMLElement {
  const part = hash.length > 1 ? document.getElementById(hash.slice(1)) : null;
  return part ?? main.querySelector<HTMLElement>('h1') ?? main;
}

export function RouteFocus(): null {
  const { pathname, hash } = useLocation();
  const previousPath = useRef<string | null>(null);

  useEffect(() => {
    const before = previousPath.current;
    previousPath.current = pathname;
    const main = document.getElementById(MAIN_ID);
    if (main === null || before === null || before === pathname) return;
    const active = document.activeElement;
    if (active !== null && active !== main && main.contains(active)) return;
    const target = focusTarget(main, hash);
    if (target.tagName === 'H1') window.scrollTo(0, 0);
    else if (typeof target.scrollIntoView === 'function') target.scrollIntoView({ block: 'start' });
    target.focus({ preventScroll: true });
  }, [pathname, hash]);

  return null;
}
