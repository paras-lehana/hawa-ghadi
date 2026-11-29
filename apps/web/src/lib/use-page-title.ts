/** A distinct document title per page, so tabs and screen readers say where the reader is. */
import { useEffect } from 'react';

const PRODUCT_NAME = 'Hawa Ghadi';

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
