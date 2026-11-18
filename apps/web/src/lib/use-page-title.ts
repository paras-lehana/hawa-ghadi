/**
 * Sets the document title for the current page.
 *
 * Responsibility: a distinct title per route, so browser tabs and screen readers say where the
 * reader is (WCAG 2.4.2). Boundary: each page passes its own words.
 */
import { useEffect } from 'react';

export const PRODUCT_NAME = 'Hawa Ghadi';

/**
 * Sets `document.title` to "<title> · Hawa Ghadi" while the calling page is mounted.
 * @example
 * usePageTitle('How it works');
 */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · ${PRODUCT_NAME}`;
  }, [title]);
}
