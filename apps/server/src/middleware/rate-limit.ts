/**
 * Per-client token-bucket rate limiter.
 *
 * Responsibility: cap how fast one client calls the API (AI routes cost free-tier quota, air
 * routes cost Open-Meteo calls) with a smooth refill, keyed by the injected client-key function.
 * Boundary: in-memory per instance; the clock is injected for tests.
 */
import { appError } from '@hawa-ghadi/core';
import type { Request, RequestHandler } from 'express';
import { sendError } from '../http/respond.js';

/** One minute: the unit the limits are expressed in, and how often idle buckets are swept. */
const WINDOW_MS = 60_000;

export interface RateLimitOptions {
  /** Requests allowed per minute; also the burst size. */
  readonly perMinute: number;
  readonly now: () => number;
  readonly keyOf: (req: Request) => string;
}

/**
 * A limiter that answers 429 `RATE_LIMITED` with Retry-After when a bucket is empty.
 * @example
 * api.use(createRateLimiter({ perMinute: 120, now: Date.now, keyOf }));
 */
export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const { perMinute, now, keyOf } = options;
  const refillPerMs = perMinute / WINDOW_MS;
  const buckets = new Map<string, { tokens: number; updatedAt: number }>();
  let lastSweep = now();

  return (req, res, next) => {
    const at = now();
    if (at - lastSweep >= WINDOW_MS) {
      // A bucket idle for a full window is back at capacity, so forgetting it changes nothing.
      for (const [key, idle] of buckets) if (at - idle.updatedAt >= WINDOW_MS) buckets.delete(key);
      lastSweep = at;
    }
    const key = keyOf(req);
    const bucket = buckets.get(key) ?? { tokens: perMinute, updatedAt: at };
    bucket.tokens = Math.min(perMinute, bucket.tokens + (at - bucket.updatedAt) * refillPerMs);
    bucket.updatedAt = at;
    buckets.set(key, bucket);
    if (bucket.tokens < 1) {
      res.setHeader('Retry-After', String(Math.ceil((1 - bucket.tokens) / refillPerMs / 1_000)));
      sendError(res, appError('RATE_LIMITED'));
      return;
    }
    bucket.tokens -= 1;
    next();
  };
}
