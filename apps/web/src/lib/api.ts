import { connection } from './connection';

/** An API answer with an error status (4xx, 5xx). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly body: unknown,
    /** Seconds to wait, from Retry-After (429), when the API gives them. */
    readonly retryAfter?: number,
  ) {
    super(messageOf(body) ?? `Error ${status}`);
    this.name = 'ApiError';
  }
}

/** Nest errors: `{ message: string }`, or `{ message: string[] }` for validation. */
function messageOf(body: unknown): string | undefined {
  if (typeof body !== 'object' || body === null || !('message' in body)) {
    return undefined;
  }
  const { message } = body;
  if (typeof message === 'string') return message;
  if (Array.isArray(message) && typeof message[0] === 'string') {
    return message[0];
  }
  return undefined;
}

/** Retry-After in seconds; an HTTP date or anything else is ignored. */
function retryAfterOf(response: Response): number | undefined {
  const value = response.headers.get('retry-after');
  return value !== null && /^\d+$/.test(value.trim())
    ? Number(value.trim())
    : undefined;
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/**
 * Calls the API through the /api relay, with the session cookie. Network
 * failures reject with fetch's own TypeError, and mark Kanbase unreachable
 * (`connection`) until the next answer.
 */
export async function apiFetch<T>(
  path: string,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const headers = new Headers({ accept: 'application/json' });
  if (init.body !== undefined) headers.set('content-type', 'application/json');

  // The language shown, kept on <html>: the API writes its emails in it.
  const { lang } = document.documentElement;
  if (lang) headers.set('accept-language', lang);

  let response: Response;
  try {
    response = await fetch(`/api${path}`, {
      method: init.method ?? 'GET',
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: 'same-origin',
      signal: init.signal,
    });
  } catch (error) {
    // No answer at all (an abort is a DOMException: says nothing).
    if (error instanceof TypeError) connection.set(false);
    throw error;
  }
  connection.set(true);

  const body = await readBody(response);
  if (!response.ok) {
    throw new ApiError(response.status, body, retryAfterOf(response));
  }
  return body as T;
}
