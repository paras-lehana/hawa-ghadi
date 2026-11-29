/**
 * Startup self-test: the fail-closed gate that runs before the server listens.
 *
 * Responsibility: name every LLM setting the allow-list refused and decide: production refuses to
 * start, development and tests start offline with a warning. Boundary: pure. The air-data hosts
 * are fixed in code and checked on every call (air/upstream.ts), so no setting can move them.
 */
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
export function runSelfTest(config: Pick<ServerConfig, 'refused' | 'nodeEnv'>): SelfTestResult {
  const problems = config.refused.map((it) => `${it.name} ${it.reason}; AI features stay offline.`);
  // In production a refused outbound setting is a deploy error, so fail closed.
  const refuse = problems.length > 0 && config.nodeEnv === 'production';
  return { decision: refuse ? 'refuse' : 'start', problems };
}
