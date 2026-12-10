import { ApiError } from './api';

export type ErrorKey =
  | 'Errors.network'
  | 'Errors.server'
  | 'Errors.tooManyAttempts'
  | 'Errors.tooManyAttemptsLater'
  | 'Errors.unknown';

export interface ErrorDescription {
  key: ErrorKey;
  values?: { minutes: number };
}

/**
 * The message key for a failed request that no form handles itself (401,
 * 409 are for the feature). Never shows the API's or browser's own text.
 */
export function describeError(error: unknown): ErrorDescription {
  // fetch rejects with a TypeError when the network fails.
  if (error instanceof TypeError) return { key: 'Errors.network' };
  if (!(error instanceof ApiError)) return { key: 'Errors.unknown' };
  if (error.status >= 500) return { key: 'Errors.server' };
  if (error.status === 429) {
    // Retry-After 0: the wait is already over, no minutes to give.
    if (!error.retryAfter) {
      return { key: 'Errors.tooManyAttemptsLater' };
    }
    const minutes = Math.max(1, Math.ceil(error.retryAfter / 60));
    return { key: 'Errors.tooManyAttempts', values: { minutes } };
  }
  return { key: 'Errors.unknown' };
}

/**
 * A failure that has nothing to do with what the user typed: no network,
 * a server error, anything unexpected. It goes to a toast; a refusal (4xx)
 * stays in the form that sent the request.
 */
export function isTechnicalError(error: unknown): boolean {
  return !(error instanceof ApiError) || error.status >= 500;
}
