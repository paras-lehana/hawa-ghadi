/**
 * Process entry point — wires real dependencies and starts listening.
 *
 * Responsibility: load config, run the startup self-test (production refuses to start on a
 * refused outbound setting), choose the model client (the gateway with its daily budget guard, or
 * the offline twins), log JSON lines to stdout and close gracefully on SIGTERM, which Docker sends
 * before stopping the container. Boundary: no application logic.
 */
import { randomUUID } from 'node:crypto';
import { loadConfig } from './config.js';
import { applyServerLimits, serverLimits } from './http/server-limits.js';
import { createJsonLogger } from './logger.js';
import { runSelfTest } from './self-test.js';
import { buildApp } from './server.js';
import { createDailyBudget } from './services/daily-budget.js';
import { createGenAiClient, createOfflineGenAiClient } from './services/genai-client.js';
import { createLlmServiceCaller } from './services/llm-service-caller.js';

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
const genai =
  llm === undefined
    ? createOfflineGenAiClient()
    : createGenAiClient({
        caller: createLlmServiceCaller({ ...llm, fetch }),
        models: llm.models,
        timeoutMs: config.llmTimeoutMs,
        now: Date.now,
        budget: createDailyBudget({ limits: llm.dailyLimits, now: Date.now }),
      });
const app = buildApp(config, { genai, fetch, now: Date.now, logger, newRequestId: randomUUID });
const server = app.listen(config.port, () => {
  const models = genai.models.join(',');
  logger.log('INFO', 'server listening', { port: config.port, version: config.appVersion, models });
});
applyServerLimits(
  server,
  serverLimits({ modelTimeoutMs: config.llmTimeoutMs, models: genai.models.length }),
);

process.on('SIGTERM', () => {
  logger.log('INFO', 'SIGTERM received, closing server');
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), SHUTDOWN_GRACE_MS).unref();
});
