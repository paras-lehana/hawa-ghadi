/**
 * The six AQI category colours, from core's one colour table, as CSS custom properties.
 *
 * Responsibility: put `AQI_CATEGORY_STYLE` (the CPCB fill, the ink on it, and the AA-safe text
 * colour per theme) on the plan's root element as `--aqi-<category>-fill|on|text`, so the dial, the
 * legend, the pills and the table all read the same values and the stylesheet holds no second copy.
 * Boundary: a layout effect, so the variables exist before the first paint; the values are set
 * through the CSSOM (`style.setProperty`), which the strict CSP (`style-src 'self'`) allows,
 * unlike an inline style attribute.
 */
import { type RefObject, useLayoutEffect } from 'react';
import { AQI_CATEGORY_STYLE } from '@hawa-ghadi/core/domain';
import { AQI_CATEGORIES } from '@hawa-ghadi/core/schemas';

/**
 * Applies the category colours to the element the ref points at.
 * @example
 * const root = useRef<HTMLDivElement>(null);
 * useCategoryColours(root);
 */
export function useCategoryColours(root: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const element = root.current;
    if (element === null) return;
    for (const category of AQI_CATEGORIES) {
      const style = AQI_CATEGORY_STYLE[category];
      element.style.setProperty(`--aqi-${category}-fill`, style.fill);
      element.style.setProperty(`--aqi-${category}-on`, style.onFill);
      // `light-dark()` follows the theme (tokens.css sets color-scheme), so one value serves both.
      element.style.setProperty(
        `--aqi-${category}-text`,
        `light-dark(${style.textLight}, ${style.textDark})`,
      );
    }
  }, [root]);
}
