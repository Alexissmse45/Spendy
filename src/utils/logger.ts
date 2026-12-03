/**
 * Minimal logger that never prints financial values.
 *
 * Pass a scope and a human message. Error objects are reduced to their
 * name/code/message — never pass records, amounts or user documents here.
 */
type Level = 'debug' | 'info' | 'warn' | 'error';

function describe(err: unknown): string {
  if (!err) return '';
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return `${err.name}${code ? `(${String(code)})` : ''}: ${err.message}`;
  }
  if (typeof err === 'string') return err;
  return '[non-error value]';
}

function log(level: Level, scope: string, message: string, err?: unknown) {
  if (level === 'debug' && !__DEV__) return;
  const line = `[spendy:${scope}] ${message}${err ? ` — ${describe(err)}` : ''}`;
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line);
}

export const logger = {
  debug: (scope: string, message: string, err?: unknown) => log('debug', scope, message, err),
  info: (scope: string, message: string, err?: unknown) => log('info', scope, message, err),
  warn: (scope: string, message: string, err?: unknown) => log('warn', scope, message, err),
  error: (scope: string, message: string, err?: unknown) => log('error', scope, message, err),
};
