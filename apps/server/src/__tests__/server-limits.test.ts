/**
 * Tests for http/server-limits.ts on a real but unstarted Node server: the limits are applied and
 * leave room for every model attempt.
 */
import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { applyServerLimits, serverLimits } from '../http/server-limits.js';
import { generationBudgetMs } from '../services/retry-timing.js';
import { AI_JOB_MS } from '../services/service-kit.js';

describe('server limits', () => {
  it('gives one request its whole AI budget plus a margin, inside the proxy’s 100 s', () => {
    // The default 25 s attempt: one generation, its slot wait and a second try all fit the job.
    expect(AI_JOB_MS).toBeGreaterThan(generationBudgetMs(25_000) + 10_000);
    const limits = serverLimits({ aiRequestMs: AI_JOB_MS });
    expect(limits.requestTimeout).toBeGreaterThan(AI_JOB_MS);
    expect(limits.requestTimeout).toBeLessThanOrEqual(100_000);
  });

  it('applies every limit to the server, with keep-alive longer than the header timeout', () => {
    const limits = serverLimits({ aiRequestMs: AI_JOB_MS });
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
