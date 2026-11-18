/**
 * Integrations barrel (`@hawa-ghadi/core/integrations`): no-key Google and WhatsApp links.
 *
 * Responsibility: the browser-safe entry point for Calendar templates, Maps search and
 * directions, Gmail compose (and mailto:), YouTube search and wa.me links.
 * Boundary: URL and string construction only; no network, no keys.
 */
export * from './google-links.js';
