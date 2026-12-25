import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch } from './api';
import { connection } from './connection';

function stubFetch(response: Response) {
  const fetchMock = vi.fn((_input: string, _init?: RequestInit) =>
    Promise.resolve(response),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

async function errorOf(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe('apiFetch', () => {
  it('GETs /api + path with the session cookie and returns the JSON', async () => {
    const fetchMock = stubFetch(json([{ id: '1' }]));

    await expect(apiFetch('/boards')).resolves.toEqual([{ id: '1' }]);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/boards',
      expect.objectContaining({ credentials: 'same-origin' }),
    );
  });

  it('asks for JSON', async () => {
    const fetchMock = stubFetch(json({}));

    await apiFetch('/boards');

    const init = fetchMock.mock.calls[0]![1]!;
    expect(new Headers(init.headers).get('accept')).toBe('application/json');
  });

  it('gives the language shown, for the emails the API writes', async () => {
    const fetchMock = stubFetch(json({}));
    document.documentElement.lang = 'fr';

    await apiFetch('/auth/register', { method: 'POST', body: {} });

    const init = fetchMock.mock.calls[0]![1]!;
    expect(new Headers(init.headers).get('accept-language')).toBe('fr');
  });

  it('sends a body as JSON', async () => {
    const fetchMock = stubFetch(json({ id: '1' }, 201));

    await apiFetch('/boards', { method: 'POST', body: { title: 'Personal' } });

    const init = fetchMock.mock.calls[0]![1]!;
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('content-type')).toBe(
      'application/json',
    );
    expect(init.body).toBe('{"title":"Personal"}');
  });

  it('returns undefined for 204 No Content', async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(apiFetch('/boards/1', { method: 'DELETE' })).resolves.toBe(
      undefined,
    );
  });

  it("throws an ApiError with the API's message", async () => {
    stubFetch(json({ message: 'Unauthorized', statusCode: 401 }, 401));
    const error = await errorOf(apiFetch('/boards'));
    expect(error.status).toBe(401);
    expect(error.message).toBe('Unauthorized');
  });

  it('uses the first validation message', async () => {
    stubFetch(
      json({ message: ['title should not be empty'], statusCode: 400 }, 400),
    );
    const error = await errorOf(apiFetch('/boards'));
    expect(error.message).toBe('title should not be empty');
  });

  it('handles an error page that is not JSON', async () => {
    stubFetch(new Response('<html>Bad gateway</html>', { status: 502 }));
    const error = await errorOf(apiFetch('/boards'));
    expect(error.status).toBe(502);
    expect(error.message).toBe('Error 502');
  });

  it('handles an empty error body', async () => {
    stubFetch(new Response(null, { status: 500 }));
    const error = await errorOf(apiFetch('/boards'));
    expect(error.status).toBe(500);
    expect(error.message).toBe('Error 500');
  });
});

describe('ApiError.retryAfter', () => {
  it('reads Retry-After in seconds', async () => {
    stubFetch(
      new Response(JSON.stringify({ statusCode: 429 }), {
        status: 429,
        headers: { 'retry-after': '700' },
      }),
    );
    const error = await errorOf(apiFetch('/auth/login', { method: 'POST' }));
    expect(error.retryAfter).toBe(700);
  });

  it('ignores a Retry-After that is not a number of seconds', async () => {
    stubFetch(
      new Response(null, {
        status: 429,
        headers: { 'retry-after': 'Wed, 21 Oct 2026 07:28:00 GMT' },
      }),
    );
    const error = await errorOf(apiFetch('/auth/login', { method: 'POST' }));
    expect(error.retryAfter).toBeUndefined();
  });

  it('is undefined without the header', async () => {
    stubFetch(new Response(null, { status: 429 }));
    const error = await errorOf(apiFetch('/auth/login', { method: 'POST' }));
    expect(error.retryAfter).toBeUndefined();
  });
});

describe('apiFetch and the connection', () => {
  beforeEach(() => {
    connection.set(true);
  });

  it('marks Kanbase unreachable when a request gets no answer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );
    await expect(apiFetch('/boards')).rejects.toBeInstanceOf(TypeError);
    expect(connection.isReachable()).toBe(false);
  });

  it('marks it reachable again on any answer, even an error', async () => {
    connection.set(false);
    stubFetch(json({ message: 'boom' }, 500));
    await apiFetch('/boards').catch(() => undefined);
    expect(connection.isReachable()).toBe(true);
  });

  it('says nothing of the connection for a request canceled on purpose', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new DOMException('Aborted', 'AbortError'))),
    );
    await apiFetch('/boards').catch(() => undefined);
    expect(connection.isReachable()).toBe(true);
  });

  it('tells its listeners when it changes, once', () => {
    const listener = vi.fn();
    const stop = connection.subscribe(listener);
    connection.set(false);
    connection.set(false);
    connection.set(true);
    stop();
    connection.set(false);
    expect(listener.mock.calls).toEqual([[false], [true]]);
  });
});
