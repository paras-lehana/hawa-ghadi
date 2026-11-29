/**
 * Structured logger: one JSON object per line (`severity`, `message` and flat fields) on an
 * injected sink. Callers never pass in bodies, queries, keys or addresses.
 */

type LogSeverity = 'INFO' | 'WARNING' | 'ERROR';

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
