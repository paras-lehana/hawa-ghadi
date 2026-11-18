/**
 * Structured logger — one JSON object per line on an injected sink.
 *
 * Responsibility: `severity` + `message` + flat primitive fields, the shape `docker logs` and log
 * shippers parse. Boundary: bodies, queries, keys and addresses are never passed in.
 */

export type LogSeverity = 'INFO' | 'WARNING' | 'ERROR';

export interface Logger {
  log(severity: LogSeverity, message: string, fields?: Record<string, string | number>): void;
}

/**
 * A logger that writes one JSON line per entry to `sink`.
 * @example
 * createJsonLogger((line) => lines.push(line)).log('INFO', 'started', { port: 8080 });
 */
export function createJsonLogger(sink: (line: string) => void): Logger {
  return {
    log(severity, message, fields = {}) {
      sink(JSON.stringify({ ...fields, severity, message }));
    },
  };
}
