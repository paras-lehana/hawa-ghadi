/**
 * Smog behind the air clock: two soft banks of haze (dusk mauve above, dawn ochre below) and two
 * layers of fine dust that drift slowly. Each layer moves whole, so the browser shifts it on the
 * compositor instead of repainting the picture, and the drift pauses while it is off screen.
 * Decorative; base.css stops the drift for reduced motion and the pause control.
 */
import { type ReactElement, useRef } from 'react';
import { useOnScreen } from './use-on-screen';
import '../../styles/hero-art.css';

/** The dust layers' own square, stretched to cover the scene. */
const DUST_BOX = 400;
const DUST_LAYERS = [0, 1] as const;
const DUST_PER_LAYER = 9;
/** Golden-ratio steps scatter the dust evenly without randomness, so every render matches. */
const DUST_STEP_X = 0.618034;
const DUST_STEP_Y = 0.754878;
/** Three sizes of mote, from the smallest up in equal steps. */
const DUST_RADIUS_MIN = 1.2;
const DUST_RADIUS_STEP = 0.8;
const DUST_SIZE_COUNT = 3;

interface Mote {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/**
 * The motes of one dust layer, the same on every render.
 * @example
 * dustLayer(0).length; // 9
 */
export function dustLayer(layer: number): readonly Mote[] {
  return Array.from({ length: DUST_PER_LAYER }, (_unused, index) => {
    const n = layer * DUST_PER_LAYER + index + 1;
    return {
      x: Number((((n * DUST_STEP_X) % 1) * DUST_BOX).toFixed(1)),
      y: Number((((n * DUST_STEP_Y) % 1) * DUST_BOX).toFixed(1)),
      r: DUST_RADIUS_MIN + (n % DUST_SIZE_COUNT) * DUST_RADIUS_STEP,
    };
  });
}

export function SmogSky(): ReactElement {
  const sky = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(sky);
  return (
    <div
      ref={sky}
      className={onScreen ? 'smog-sky' : 'smog-sky smog-sky--paused'}
      aria-hidden="true"
    >
      <span className="smog-sky__haze smog-sky__haze--far" />
      <span className="smog-sky__haze smog-sky__haze--near" />
      {DUST_LAYERS.map((layer) => (
        <svg
          key={layer}
          className={`smog-sky__dust smog-sky__dust--${layer}`}
          viewBox={`0 0 ${DUST_BOX} ${DUST_BOX}`}
          preserveAspectRatio="xMidYMid slice"
          focusable="false"
        >
          {dustLayer(layer).map((mote) => (
            <circle key={`${mote.x}-${mote.y}`} cx={mote.x} cy={mote.y} r={mote.r} />
          ))}
        </svg>
      ))}
    </div>
  );
}
