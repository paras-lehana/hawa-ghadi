/**
 * Process entry point: wires the real clock, network, ids and stdout, then listens.
 *
 * Responsibility: load the config, stop a production start the self-test refuses, choose the model
 * client (every route with its daily budget, or the offline twins) and close cleanly on the SIGTERM
 * Docker sends before stopping the container. Boundary: no application logic.
 */
import { randomUUID } from 'node:crypto';
import { loadConfig } from './config.js';
import { applyServerLimits, serverLimits } from './http/server-limits.js';
import { createJsonLogger } from './logger.js';
import { runSelfTest } from './self-test.js';
import { buildApp } from './server.js';
import { createDailyBudget } from './services/daily-budget.js';
import { createGenAiClient, createOfflineGenAiClient } from './services/genai-client.js';
import { buildModelRoutes, routeLimits } from './services/model-routes.js';
import { AI_JOB_MS } from './services/service-kit.js';

/** Docker waits 10 s between SIGTERM and SIGKILL; exit a little before that. */
const SHUTDOWN_GRACE_MS = 8_000;

const config = loadConfig();
const logger = createJsonLogger((line) => process.stdout.write(`${line}\n`));

const selfTest = runSelfTest(config);
for (const problem of selfTest.problems) logger.log('WARNING', 'startup self-test', { problem });
if (selfTest.decision === 'refuse') {
  logger.log('ERROR', 'startup self-test failed in production; refusing to start');
  process.exit(1);
}

const llm = config.llmService;
const routes = llm === undefined ? [] : buildModelRoutes(llm, fetch);
const genai =
  llm === undefined
    ? createOfflineGenAiClient()
    : createGenAiClient({
        routes,
        timeoutMs: config.llmTimeoutMs,
        now: Date.now,
        budget: createDailyBudget({ limits: routeLimits(llm, routes), now: Date.now }),
      });
const app = buildApp(config, { genai, fetch, now: Date.now, logger, newRequestId: randomUUID });
const server = app.listen(config.port, () => {
  const models = genai.models.join(',');
  const media = config.mediaDir === undefined ? 'off' : 'on';
  logger.log('INFO', 'server listening', {
    port: config.port,
    version: config.appVersion,
    models,
    routes: routes.length,
    keys: llm === undefined ? 0 : 1 + llm.backupKeys.length,
    direct: llm?.directFallback === true ? 'on' : 'off',
    lastResort: llm?.lastResort?.endpoint ?? 'none',
    media,
  });
});
applyServerLimits(server, serverLimits({ aiRequestMs: AI_JOB_MS }));

process.on('SIGTERM', () => {
  logger.log('INFO', 'SIGTERM received, closing server');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), SHUTDOWN_GRACE_MS).unref();
});
