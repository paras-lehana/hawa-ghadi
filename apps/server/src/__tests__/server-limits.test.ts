/**
 * Responsibility: the socket limits are set on the server and leave room for every model attempt.
 * Boundary: a real but unstarted Node server; nothing listens.
 */
import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { applyServerLimits, serverLimits } from '../http/server-limits.js';

describe('server limits', () => {
  it('gives one request time for every model attempt plus a margin', () => {
    const one = serverLimits({ modelTimeoutMs: 45_000, models: 1 });
    const two = serverLimits({ modelTimeoutMs: 45_000, models: 2 });
    expect(two.requestTimeout - one.requestTimeout).toBe(45_000);
    expect(one.requestTimeout).toBeGreaterThan(45_000);
    expect(serverLimits({ modelTimeoutMs: 45_000, models: 0 }).requestTimeout).toBe(
      one.requestTimeout,
    );
  });

  it('applies every limit to the server, with keep-alive longer than the header timeout', () => {
    const limits = serverLimits({ modelTimeoutMs: 45_000, models: 2 });
    const server = applyServerLimits(createServer(), limits);
    expect({
      headersTimeout: server.headersTimeout,
      requestTimeout: server.requestTimeout,
      keepAliveTimeout: server.keepAliveTimeout,
      maxHeadersCount: server.maxHeadersCount,
    }).toEqual(limits);
    expect(limits.keepAliveTimeout).toBeGreaterThan(limits.headersTimeout);
  });
});
