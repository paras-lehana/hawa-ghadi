/**
 * Schemas barrel (`@hawa-ghadi/core/schemas`): every zod contract and its inferred type.
 *
 * Responsibility: one entry point for the household, air, plan, community, API, provenance and
 * Google-services contracts, shared by server validation, the web API client and AI-output
 * validation. Boundary: schemas only; no runtime logic beyond zod refinements and the clean-up
 * of user-typed text fields (common.ts `userTextFieldSchema`).
 */
export * from './air.js';
export * from './api.js';
export * from './common.js';
export * from './community.js';
export * from './google-services.js';
export * from './household.js';
export * from './limits.js';
export * from './maps.js';
export * from './plan.js';
export * from './privacy.js';
export * from './provenance.js';
