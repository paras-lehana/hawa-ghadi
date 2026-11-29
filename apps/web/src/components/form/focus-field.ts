/**
 * Sends the reader to a field that needs attention: scrolled into view, focused and glowing for
 * a moment, instead of an alert() box. Used by every form that validates on submit.
 */

/** How long the field glows (matches --duration-glow in tokens.css). */
const ATTENTION_MS = 3000;
const ATTENTION_CLASS = 'field--attention';

/**
 * Scrolls a field into view, focuses it and makes it glow for three seconds.
 * @example
 * focusField('people-0-label');
 */
export function focusField(id: string): void {
  const element = document.getElementById(id);
  if (element === null) return;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? true;
  if (typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' });
  }
  element.focus({ preventScroll: true });
  const frame = element.closest('.field, fieldset') ?? element;
  frame.classList.add(ATTENTION_CLASS);
  window.setTimeout(() => frame.classList.remove(ATTENTION_CLASS), ATTENTION_MS);
}
