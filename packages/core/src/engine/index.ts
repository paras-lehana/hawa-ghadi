/**
 * Engine barrel (`@hawa-ghadi/core/engine`): the pure planning engines and their public types.
 *
 * Responsibility: one entry point for building a plan (`buildPlan`), the facts the model may use
 * (`planFacts`), the community advisory (`buildAdvisory`), the Indian AQI helpers the legend uses
 * (`subIndex`, `aqiFromConcentrations`, `categoryOf`), the air map's grid (`gridAround`,
 * `gridCell`) and the range arithmetic every ledger number goes through, plus the lower-level
 * engines the tests and the web's what-if need. Boundary: pure functions only; the sourced tables
 * behind them live in `@hawa-ghadi/core/domain`.
 */
export * from '../range.js';
export * from './aqi.js';
export * from './calibrate.js';
export * from './community.js';
export * from './day/hours.js';
export * from './day/sensitive.js';
export * from './day/summary.js';
export * from './doses.js';
export * from './emissions.js';
export * from './exposure.js';
export * from './facts.js';
export * from './grap.js';
export * from './impact/ledger.js';
export * from './impact/rank.js';
export * from './impact/swaps-home.js';
export * from './impact/swaps-routine.js';
export * from './impact/words.js';
export * from './indoor.js';
export * from './map/air-grid.js';
export * from './plan-facts.js';
export * from './plan.js';
export * from './room-air.js';
export * from './routine-options.js';
export * from './routine.js';
export * from './series.js';
export * from './trace.js';
export * from './windows.js';
