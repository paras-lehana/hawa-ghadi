/**
 * Security headers for every response.
 *
 * Responsibility: a strict CSP (same-origin scripts, styles, fonts and fetches; no inline, no
 * frames, no plugins), cross-origin isolation, two-year HSTS with preload, a strict referrer
 * policy, and a Permissions-Policy allowing only same-origin geolocation ("use my location", which
 * the browser rounds to about 1 km). Boundary: headers only; helmet also drops risky defaults.
 */
import type { RequestHandler } from 'express';
import helmet from 'helmet';

/** Two years, the HSTS preload-list minimum. */
const HSTS_MAX_AGE_SECONDS = 63_072_000;

/** Location for this origin only; every other powerful feature off. */
const PERMISSIONS_POLICY =
  'geolocation=(self), accelerometer=(), camera=(), display-capture=(), gyroscope=(), ' +
  'magnetometer=(), microphone=(), midi=(), payment=(), usb=()';

/**
 * helmet with the app's CSP and hardening, plus the Permissions-Policy helmet does not set.
 * @example
 * app.use(...securityHeaders());
 */
export function securityHeaders(): RequestHandler[] {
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
          imgSrc: [self, 'data:'],
          connectSrc: [self],
          fontSrc: [self],
          objectSrc: [none],
          baseUri: [self],
          frameAncestors: [none],
          formAction: [self],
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
