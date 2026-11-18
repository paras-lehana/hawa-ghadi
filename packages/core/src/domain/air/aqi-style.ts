/**
 * AQI category colours with text colours that pass WCAG AA in light and dark themes.
 *
 * Responsibility: the one colour table for the dial, the legend and every category chip. `fill`
 * is the CPCB colour (hex from Google's local-AQI table for the CPCB scale); `onFill` is the ink
 * that sits on it; `textLight` and `textDark` are the category colour darkened or lightened until
 * it reads as text on every page background of that theme. Boundary: data only; the contrast
 * ratios are measured by a test on every run, against `AQI_STYLE_BACKGROUNDS`.
 */
import type { AqiCategory } from '../../schemas/plan.js';

export interface AqiCategoryStyle {
  readonly fill: string;
  /** Text on `fill`: near-black everywhere but Severe, which is dark enough for white. */
  readonly onFill: string;
  /** The category colour as text on the light theme's backgrounds (>= 4.5:1). */
  readonly textLight: string;
  /** The category colour as text on the dark theme's backgrounds (>= 4.5:1). */
  readonly textDark: string;
}

/** Page and surface backgrounds the web draws text on, per theme (from the design tokens). */
export const AQI_STYLE_BACKGROUNDS = {
  light: ['#ece7df', '#f6f3ee', '#ffffff', '#e3edf5'],
  dark: ['#0f1220', '#161b2c', '#1b2135', '#233150'],
} as const;

const INK = '#0A0A0F';

export const AQI_CATEGORY_STYLE: Readonly<Record<AqiCategory, AqiCategoryStyle>> = {
  good: { fill: '#00B050', onFill: INK, textLight: '#007535', textDark: '#00B552' },
  satisfactory: { fill: '#92D050', onFill: INK, textLight: '#49701E', textDark: '#92D050' },
  moderate: { fill: '#FFFF00', onFill: INK, textLight: '#696900', textDark: '#FFFF00' },
  poor: { fill: '#FF6500', onFill: INK, textLight: '#AD4500', textDark: '#FF7317' },
  'very-poor': { fill: '#FF0000', onFill: INK, textLight: '#CC0000', textDark: '#FF6E6E' },
  severe: { fill: '#C00000', onFill: '#FFFFFF', textLight: '#C00000', textDark: '#FF6E6E' },
};
