/**
 * Domain barrel (`@hawa-ghadi/core/domain`): the sourced tables behind every number and sentence.
 *
 * Responsibility: one entry point for the source register, the CPCB index table and colours, GRAP,
 * cities and old place names, the typical-day fallback, inhalation, travel and indoor-air factors,
 * emission factors, samples and shared copy. Boundary: data and tiny pure helpers only; the engines
 * live in `@hawa-ghadi/core/engine`. Every row carries a source id and a grade.
 */
export * from './air/aqi-style.js';
export * from './air/calibration.js';
export * from './air/cities.js';
export * from './air/grap.js';
export * from './air/naqi.js';
export * from './air/place-aliases.js';
export * from './air/typical-day.js';
export * from './copy.js';
export * from './emissions/modes.js';
export * from './exposure/indoor-model.js';
export * from './exposure/inhalation.js';
export * from './exposure/masks.js';
export * from './exposure/microenvironments.js';
export * from './exposure/routine-kinds.js';
export * from './home/fuels.js';
export * from './home/habits.js';
export * from './samples.js';
export * from './sources.js';
