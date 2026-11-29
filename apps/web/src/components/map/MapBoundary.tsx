/**
 * Keeps a map's failure to itself: a map chunk that did not arrive, or a map that threw while
 * drawing, leaves a sentence in its place and the page around it keeps working.
 *
 * Responsibility: React's error boundary (a class, the one form React offers) around one map.
 * Boundary: shows the fallback it is given; the words beside the map still carry its content.
 */
import { Component, type ReactNode } from 'react';

export interface MapBoundaryProps {
  readonly children: ReactNode;
  /** What stands in for the map after it failed. */
  readonly fallback: ReactNode;
}

interface MapBoundaryState {
  readonly failed: boolean;
}

export class MapBoundary extends Component<MapBoundaryProps, MapBoundaryState> {
  override state: MapBoundaryState = { failed: false };

  static getDerivedStateFromError(): MapBoundaryState {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}
