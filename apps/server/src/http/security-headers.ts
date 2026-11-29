/**
 * Security headers for every response: a strict CSP (same-origin only, no inline scripts, styles
 * or handlers, no frames, workers or plugins; the one outside origin is the air map's base tiles,
 * as images), cross-origin isolation, HSTS with preload, a strict referrer policy, and a
 * Permissions-Policy that allows only same-origin geolocation for "use my location". helmet also
 * drops its risky defaults.
 */
import type { RequestHandler } from 'express';
import helmet from 'helmet';

/** Two years, the HSTS preload-list minimum. */
const HSTS_MAX_AGE_SECONDS = 63_072_000;
/** CARTO's Positron and Dark Matter base tiles under the air map: images only, nothing scripted. */
const MAP_BASE_TILES = 'https://*.basemaps.cartocdn.com';

/** Location for this origin only; every other powerful feature off. */
const PERMISSIONS_POLICY =
  'geolocation=(self), accelerometer=(), camera=(), display-capture=(), gyroscope=(), ' +
  'magnetometer=(), microphone=(), midi=(), payment=(), usb=()';

export interface SecurityHeaderOptions {
  /** Ask browsers to load http: sub-resources over https (production only: local runs are plain http). */
  readonly upgradeInsecureRequests: boolean;
}

/**
 * helmet with the app's CSP and hardening, plus the Permissions-Policy helmet does not set.
 * @example
 * app.use(...securityHeaders({ upgradeInsecureRequests: config.nodeEnv === 'production' }));
 */
export function securityHeaders(options: SecurityHeaderOptions): RequestHandler[] {
  const self = "'self'";
  const none = "'none'";
  return [
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: [self],
          scriptSrc: [self],
          styleSrc: [self],
          imgSrc: [self, 'data:', MAP_BASE_TILES],
          connectSrc: [self],
          fontSrc: [self],
          manifestSrc: [self],
          objectSrc: [none],
          frameSrc: [none],
          workerSrc: [none],
          scriptSrcAttr: [none],
          baseUri: [self],
          frameAncestors: [none],
          formAction: [self],
          ...(options.upgradeInsecureRequests ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'same-origin' },
      strictTransportSecurity: { maxAge: HSTS_MAX_AGE_SECONDS, preload: true },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
    (_req, res, next) => {
      res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
      next();
    },
  ];
}
