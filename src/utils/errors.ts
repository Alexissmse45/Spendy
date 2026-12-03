/**
 * Centralised error mapping: converts technical errors (Firebase, SQLite,
 * network, native modules) into short messages users can act on.
 * Raw stack traces and Firebase messages are never shown to users.
 */

export type ErrorKind =
  | 'network'
  | 'auth_cancelled'
  | 'auth_failed'
  | 'session_expired'
  | 'permission_denied'
  | 'not_configured'
  | 'storage'
  | 'upload'
  | 'validation'
  | 'conflict'
  | 'unknown';

export class AppError extends Error {
  kind: ErrorKind;
  userMessage: string;
  retryable: boolean;
  constructor(kind: ErrorKind, userMessage: string, opts: { retryable?: boolean; cause?: unknown } = {}) {
    super(userMessage);
    this.name = 'AppError';
    this.kind = kind;
    this.userMessage = userMessage;
    this.retryable = opts.retryable ?? false;
    (this as { cause?: unknown }).cause = opts.cause;
  }
}

function codeOf(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err) return String((err as { code: unknown }).code);
  return '';
}

const AUTH_EXPIRED_CODES = new Set([
  'auth/user-token-expired',
  'auth/requires-recent-login',
  'auth/user-disabled',
  'auth/invalid-user-token',
  'functions/unauthenticated',
  'unauthenticated',
]);

export function isAuthExpiredError(err: unknown): boolean {
  return AUTH_EXPIRED_CODES.has(codeOf(err));
}

export function isNetworkError(err: unknown): boolean {
  const code = codeOf(err);
  if (['auth/network-request-failed', 'unavailable', 'functions/unavailable', 'deadline-exceeded', 'functions/deadline-exceeded'].includes(code))
    return true;
  const msg = err instanceof Error ? err.message.toLowerCase() : '';
  return msg.includes('network request failed') || msg.includes('offline') || msg.includes('failed to fetch');
}

export function toAppError(err: unknown, fallback = 'Something went wrong. Please try again.'): AppError {
  if (err instanceof AppError) return err;
  const code = codeOf(err);
  if (isNetworkError(err)) return new AppError('network', "You're offline or the connection is unstable. Your data is saved on this device.", { retryable: true, cause: err });
  if (isAuthExpiredError(err)) return new AppError('session_expired', 'Your session has expired. Please sign in again.', { cause: err });
  if (code === 'permission-denied' || code === 'functions/permission-denied')
    return new AppError('permission_denied', "You don't have permission to do that. Try signing in again.", { cause: err });
  if (code === 'auth/account-exists-with-different-credential')
    return new AppError('auth_failed', 'This email is already linked to a different sign-in method. Use that method instead.', { cause: err });
  if (code === 'auth/invalid-credential')
    return new AppError('auth_failed', 'Google could not verify your account. Please try again.', { retryable: true, cause: err });
  if (code === 'functions/failed-precondition' || code === 'functions/not-found' || code === 'functions/internal')
    return new AppError('not_configured', 'This feature is not available right now. Please try again later.', { retryable: true, cause: err });
  if (code === 'resource-exhausted' || code === 'functions/resource-exhausted')
    return new AppError('network', 'The server is busy. Please try again in a moment.', { retryable: true, cause: err });
  const msg = err instanceof Error ? err.message : '';
  if (/database|sqlite|disk|SQLITE_/i.test(msg))
    return new AppError('storage', "Spendy couldn't access its storage on this device. Your existing data was not changed.", { retryable: true, cause: err });
  return new AppError('unknown', fallback, { retryable: true, cause: err });
}
