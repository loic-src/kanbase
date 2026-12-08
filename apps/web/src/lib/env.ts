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
