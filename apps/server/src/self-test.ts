/**
 * Startup self-test — the fail-closed gate that runs before the server listens.
 *
 * Responsibility: list every setting that would send data to an unexpected host or silently lose
 * the AI (refused LLM settings, an air-data URL off the upstream allow-list) and decide: production
 * refuses to start; development and tests start offline with a warning. Boundary: pure.
 */
import { isAllowedUpstream } from './air/upstream.js';
import type { ServerConfig } from './config.js';

export interface SelfTestResult {
  readonly decision: 'start' | 'refuse';
  /** One fixed sentence per problem, naming the setting but never its value. */
  readonly problems: readonly string[];
}

/**
 * Checks the configuration the server is about to start with.
 * @example
 * runSelfTest(loadConfig({})).decision; // 'start' (offline by choice)
 */
export function runSelfTest(config: ServerConfig): SelfTestResult {
  const llm = config.refused.map((it) => `${it.name} ${it.reason}; AI features stay offline.`);
  const upstreams = Object.entries(config.upstreams)
    .filter(([, url]) => !isAllowedUpstream(url))
    .map(
      ([name]) => `upstreams.${name} is not on the upstream allow-list; air data stays offline.`,
    );
  const problems = [...llm, ...upstreams];
  // Security: in production a refused outbound setting is a deploy error, so fail closed.
  const refuse = problems.length > 0 && config.nodeEnv === 'production';
  return { decision: refuse ? 'refuse' : 'start', problems };
}
