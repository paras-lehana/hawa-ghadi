/**
 * Per-client token-bucket rate limiter.
 *
 * Responsibility: cap how fast one client calls the API (AI routes cost free-tier quota, air
 * routes cost Open-Meteo calls) with a smooth refill, keyed by the injected client-key function.
 * Boundary: in-memory per instance, with a cap on how many clients it tracks at once; the clock is
 * injected for tests.
 */
import { appError } from '@hawa-ghadi/core';
import type { Request, RequestHandler } from 'express';
import { sendError } from '../http/respond.js';
import { MINUTE_MS, SECOND_MS } from '../time.js';

/** One minute: the unit the limits are expressed in, and how often idle buckets are swept. */
const WINDOW_MS = MINUTE_MS;
/** Clients tracked at once: far above real traffic, it bounds memory when keys rotate fast. */
const MAX_BUCKETS = 10_000;

export interface RateLimitOptions {
  /** Requests allowed per minute; also the burst size. */
  readonly perMinute: number;
  readonly now: () => number;
  readonly keyOf: (req: Request) => string;
  /** At most this many clients at once; a new one past it waits for the next sweep. */
  readonly maxBuckets?: number;
}

/**
 * A limiter that answers 429 `RATE_LIMITED` with Retry-After when a bucket is empty.
 * @example
 * api.use(createRateLimiter({ perMinute: 120, now: Date.now, keyOf }));
 */
export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const { perMinute, now, keyOf, maxBuckets = MAX_BUCKETS } = options;
  const refillPerMs = perMinute / WINDOW_MS;
  const buckets = new Map<string, { tokens: number; updatedAt: number }>();
  let lastSweep = now();

  // A bucket idle for a full window is back at capacity, so forgetting it changes nothing.
  const sweep = (at: number): void => {
    for (const [key, idle] of buckets) if (at - idle.updatedAt >= WINDOW_MS) buckets.delete(key);
    lastSweep = at;
  };

  return (req, res, next) => {
    const at = now();
    if (at - lastSweep >= WINDOW_MS) sweep(at);
    const key = keyOf(req);
    if (!buckets.has(key) && buckets.size >= maxBuckets) sweep(at);
    if (!buckets.has(key) && buckets.size >= maxBuckets) {
      // Known clients keep their buckets; only a new one waits for room.
      res.setHeader('Retry-After', String(WINDOW_MS / SECOND_MS));
      sendError(res, appError('RATE_LIMITED'));
      return;
    }
    const bucket = buckets.get(key) ?? { tokens: perMinute, updatedAt: at };
    bucket.tokens = Math.min(perMinute, bucket.tokens + (at - bucket.updatedAt) * refillPerMs);
    bucket.updatedAt = at;
    buckets.set(key, bucket);
    if (bucket.tokens < 1) {
      res.setHeader(
        'Retry-After',
        String(Math.ceil((1 - bucket.tokens) / refillPerMs / SECOND_MS)),
      );
      sendError(res, appError('RATE_LIMITED'));
      return;
    }
    bucket.tokens -= 1;
    next();
  };
}
