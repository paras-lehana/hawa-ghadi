/**
 * Tests for http/server-limits.ts on a real but unstarted Node server: the limits are applied and
 * leave room for every model attempt.
 */
import { createServer } from 'node:http';
import { describe, expect, it } from 'vitest';
import { applyServerLimits, serverLimits } from '../http/server-limits.js';
import { aiRequestBudgetMs } from '../services/compose.js';
import { generationBudgetMs } from '../services/retry-timing.js';
import { SECOND_TRY_MS } from '../services/service-kit.js';

describe('server limits', () => {
  it('gives one request its whole AI budget plus a margin, inside the proxy’s 100 s', () => {
    const budget = aiRequestBudgetMs(25_000);
    expect(budget).toBeGreaterThan(generationBudgetMs(25_000) + SECOND_TRY_MS);
    const limits = serverLimits({ aiRequestMs: budget });
    expect(limits.requestTimeout).toBeGreaterThan(budget);
    expect(limits.requestTimeout).toBeLessThanOrEqual(100_000);
    expect(aiRequestBudgetMs(30_000) - budget).toBe(generationBudgetMs(5_000));
  });

  it('applies every limit to the server, with keep-alive longer than the header timeout', () => {
    const limits = serverLimits({ aiRequestMs: aiRequestBudgetMs(25_000) });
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
