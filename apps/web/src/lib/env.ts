const LOCAL_API_URL = 'http://localhost:3000';

/**
 * Base URL of the API that /api/* is relayed to. Server-side only, read on
 * each call so it comes from the runtime environment, not the build.
 */
export function apiUrl(): string {
  const value = process.env.API_URL?.trim();
  if (value) return value.replace(/\/+$/, '');
  if (process.env.NODE_ENV === 'production') {
    throw new Error('API_URL is not set');
  }
  return LOCAL_API_URL;
}

/**
 * Shared with the API (its RELAY_SECRET): the relay sends it with the
 * client's IP, so the API's login rate limit counts that IP rather than
 * the relay's. Server-side only; unset in development.
 */
export function relaySecret(): string | undefined {
  return process.env.RELAY_SECRET?.trim() || undefined;
}
