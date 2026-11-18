/**
 * Printing just the community notice.
 *
 * Responsibility: mark the page as "printing the notice" for the length of one print job, so the
 * print stylesheet (styles/plan/panels.css) hides everything else, then clear the mark when the
 * dialog closes (`afterprint`). Boundary: a data attribute on <html> and `window.print`; no style
 * is written from script.
 */

/** The `data-print` value the print stylesheet looks for. */
export const PRINT_NOTICE = 'notice';

/**
 * Opens the print dialog for the notice alone.
 * @example
 * printNoticeOnly();
 */
export function printNoticeOnly(): void {
  const root = document.documentElement;
  root.dataset['print'] = PRINT_NOTICE;
  const clear = (): void => {
    delete root.dataset['print'];
    window.removeEventListener('afterprint', clear);
  };
  window.addEventListener('afterprint', clear);
  window.print();
}
