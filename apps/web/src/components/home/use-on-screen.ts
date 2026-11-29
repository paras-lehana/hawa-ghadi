/**
 * Whether an element is on screen, so decorative loops can pause while nobody can see them and the
 * phone spends nothing drawing them. Browsers without IntersectionObserver always report on screen.
 */
import { type RefObject, useEffect, useState } from 'react';

/**
 * True while the element the ref points at overlaps the viewport.
 * @example
 * const box = useRef<HTMLDivElement>(null);
 * const onScreen = useOnScreen(box);
 */
export function useOnScreen(ref: RefObject<Element | null>): boolean {
  const [onScreen, setOnScreen] = useState(true);
  useEffect(() => {
    const element = ref.current;
    if (element === null || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) setOnScreen(entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return onScreen;
}
