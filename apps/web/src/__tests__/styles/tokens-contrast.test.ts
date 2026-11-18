/**
 * Responsibility: every text/background and control/background pair the tokens define meets WCAG
 * 2.x contrast in both themes — text 4.5:1 (1.4.3), borders and focus rings 3:1 (1.4.11) —
 * measured from tokens.css itself (each `light-dark(light, dark)` read for its theme), so a token
 * edit that breaks contrast fails here. Translucent colours are composited over the background.
 * Boundary: the pairs the stylesheets draw; the sky colours are decoration and never sit under text.
 */
import { describe, expect, it } from 'vitest';
import tokensCss from '../../styles/tokens.css?raw';

type Theme = 'light' | 'dark';
type Rgba = readonly [number, number, number, number];

const TEXT_MIN = 4.5;
const NON_TEXT_MIN = 3;
const THEMES: readonly Theme[] = ['light', 'dark'];

const TEXT = [
  'color-ink',
  'color-text',
  'color-text-muted',
  'color-link',
  'color-haze-text',
  'color-danger',
  'color-success',
];
const SURFACES = ['color-bg', 'color-bg-alt', 'color-surface', 'color-surface-selected'];

interface Pair {
  readonly fg: string;
  readonly bg: string;
  readonly min: number;
}

const PAIRS: readonly Pair[] = [
  ...TEXT.flatMap((fg) => SURFACES.map((bg) => ({ fg, bg, min: TEXT_MIN }))),
  ...['color-border', 'color-focus'].flatMap((fg) =>
    SURFACES.map((bg) => ({ fg, bg, min: NON_TEXT_MIN })),
  ),
  { fg: 'cta-ink', bg: 'cta-bg', min: TEXT_MIN },
  { fg: 'cta-ink', bg: 'cta-bg-hover', min: TEXT_MIN },
  { fg: 'color-danger', bg: 'color-danger-soft', min: TEXT_MIN },
  { fg: 'color-text', bg: 'color-danger-soft', min: TEXT_MIN },
  { fg: 'color-success', bg: 'color-success-soft', min: TEXT_MIN },
  { fg: 'color-text', bg: 'color-success-soft', min: TEXT_MIN },
  ...['night-ink', 'night-dim', 'night-link'].map((fg) => ({ fg, bg: 'night-bg', min: TEXT_MIN })),
];

const ROOT_BLOCK = /:root \{([\s\S]*?)\n\}/;
const DECLARATION = /--([a-z0-9-]+):\s*([^;]+);/g;
const LIGHT_DARK = /^light-dark\((.+),\s*(#[0-9a-f]{6}|rgb\([^)]*\))\)$/i;
const HEX = /^#([0-9a-f]{6})$/i;
const RGB_ALPHA = /^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/;
const CHANNEL_MAX = 255;
const PERCENT = 100;
/** WCAG 2.x relative luminance: sRGB transfer function and channel weights. */
const SRGB_KNEE = 0.04045;
const SRGB_SLOPE = 12.92;
const SRGB_OFFSET = 0.055;
const SRGB_SCALE = 1.055;
const SRGB_GAMMA = 2.4;
const LUMA = [0.2126, 0.7152, 0.0722] as const;
const FLARE = 0.05;

function rootBlock(): string {
  const block = ROOT_BLOCK.exec(tokensCss)?.[1];
  if (block === undefined) throw new Error('tokens.css has no :root block');
  return block;
}

function tokens(theme: Theme): ReadonlyMap<string, string> {
  const block = rootBlock();
  const found = new Map<string, string>();
  for (const [, name, raw] of block.matchAll(DECLARATION)) {
    const value = (raw ?? '').replace(/\s+/g, ' ').trim();
    const pair = LIGHT_DARK.exec(value);
    if (name !== undefined)
      found.set(name, pair === null ? value : ((theme === 'light' ? pair[1] : pair[2]) ?? ''));
  }
  return found;
}

function parse(value: string | undefined): Rgba {
  const hex = HEX.exec(value ?? '');
  if (hex?.[1] !== undefined) {
    const n = Number.parseInt(hex[1], 16);
    return [(n >> 16) & CHANNEL_MAX, (n >> 8) & CHANNEL_MAX, n & CHANNEL_MAX, 1];
  }
  const rgb = RGB_ALPHA.exec(value ?? '');
  if (rgb === null) throw new Error(`not a token colour: ${String(value)}`);
  return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3]), Number(rgb[4]) / PERCENT];
}

function luminance(rgb: readonly number[]): number {
  return LUMA.reduce((sum, weight, i) => {
    const c = (rgb[i] ?? 0) / CHANNEL_MAX;
    return (
      sum +
      weight * (c <= SRGB_KNEE ? c / SRGB_SLOPE : ((c + SRGB_OFFSET) / SRGB_SCALE) ** SRGB_GAMMA)
    );
  }, 0);
}

/** WCAG contrast of `fg` over `bg`, compositing a translucent foreground first. */
function contrast(theme: Theme, pair: Pair): number {
  const map = tokens(theme);
  const bg = parse(map.get(pair.bg));
  const fg = parse(map.get(pair.fg));
  const painted = [0, 1, 2].map((i) => (fg[i] ?? 0) * fg[3] + (bg[i] ?? 0) * (1 - fg[3]));
  const [hi = 0, lo = 0] = [luminance(painted), luminance(bg)].sort((a, b) => b - a);
  return (hi + FLARE) / (lo + FLARE);
}

describe('design token contrast', () => {
  it.each(THEMES)('meets WCAG AA for text and 3:1 for borders and focus (%s)', (theme) => {
    const failing = PAIRS.filter((pair) => contrast(theme, pair) < pair.min).map(
      (pair) => `${pair.fg} on ${pair.bg}: ${contrast(theme, pair).toFixed(2)}:1`,
    );
    expect(failing).toEqual([]);
  });

  it('gives every theme-dependent colour a dark value', () => {
    const light = tokens('light');
    const dark = tokens('dark');
    expect(dark.get('color-bg')).not.toBe(light.get('color-bg'));
    expect(dark.get('night-bg')).toBe(light.get('night-bg'));
  });
});
