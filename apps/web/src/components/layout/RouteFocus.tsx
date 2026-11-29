/**
 * Where focus goes after a page change, for keyboard and screen-reader users.
 *
 * Responsibility: scroll to the top and focus the new page's h1, or the part of the page the link
 * names (`/about#sources`). Boundary: the first load is left to the browser, focus already inside
 * main is kept, and a `#h=` share link is not a part of the page.
 */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { ELEMENT_IDS } from '../ui/element-ids';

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
    const main = document.getElementById(ELEMENT_IDS.main);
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
