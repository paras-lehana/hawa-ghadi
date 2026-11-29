/**
 * Public API of @hawa-ghadi/core (the server's entry point).
 *
 * Responsibility: re-export every subpath (schemas, domain, engine, genai, integrations) plus
 * the server-only helpers (result and error types, formatting, dates, PII redaction, text
 * hygiene, the Google services catalog). Boundary: everything here is pure. The web takes domain
 * logic from the subpaths and only small shared helpers (dates, errors, results) from here; the
 * package has no side effects, so the bundler drops everything the web does not use.
 */
export * from './result.js';
export * from './errors.js';
export * from './format.js';
export * from './dates.js';
export * from './domain/index.js';
export * from './schemas/index.js';
export * from './engine/index.js';
export * from './genai/index.js';
export * from './integrations/index.js';
export * from './privacy/redact.js';
export * from './security/normalise.js';
export * from './security/sanitize.js';
export * from './google/service-catalog.js';
