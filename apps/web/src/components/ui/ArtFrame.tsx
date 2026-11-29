/**
 * The root of every small decorative picture: an SVG hidden from assistive technology (the words
 * beside it say the same) and never a Tab stop. Pictures share one 160 × 112 frame, so they line
 * up, unless they draw on another, such as the air clock's 360 square.
 */
import type { ReactElement, ReactNode } from 'react';

const ART_VIEW_BOX = '0 0 160 112';

export interface ArtFrameProps {
  readonly children: ReactNode;
  readonly className?: string;
  readonly viewBox?: string;
}

export function ArtFrame({
  children,
  className = 'art',
  viewBox = ART_VIEW_BOX,
}: ArtFrameProps): ReactElement {
  return (
    <svg className={className} viewBox={viewBox} aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}
