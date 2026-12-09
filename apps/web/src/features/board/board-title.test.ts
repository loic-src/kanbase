import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { boardTitle } from './board-title';

const fetchMock = vi.fn();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

describe('boardTitle', () => {
  it('asks the API with the session cookie and gives the title', async () => {
    fetchMock.mockResolvedValue(
      json(200, { id: 'b1', title: 'Site du studio' }),
    );
    await expect(boardTitle('b1', 'http://api:3000/v1', 'tok')).resolves.toBe(
      'Site du studio',
    );
    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(String(url)).toBe('http://api:3000/v1/boards/b1');
    expect(new Headers(init.headers).get('cookie')).toBe('access_token=tok');
    expect(init.cache).toBe('no-store');
  });

  it('keeps the id in its path segment', async () => {
    fetchMock.mockResolvedValue(json(400, {}));
    await boardTitle('../users?x=1', 'http://api:3000', 'tok');
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(
      'http://api:3000/boards/..%2Fusers%3Fx%3D1',
    );
  });

  it('gives nothing without a session, and does not ask', async () => {
    await expect(boardTitle('b1', 'http://api:3000', undefined)).resolves.toBe(
      null,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([404, 401, 500])('gives nothing on a %i', async (status) => {
    fetchMock.mockResolvedValue(json(status, { message: 'Non' }));
    await expect(boardTitle('b1', 'http://api:3000', 'tok')).resolves.toBe(
      null,
    );
  });

  it('gives nothing when the API cannot be reached', async () => {
    fetchMock.mockRejectedValue(new TypeError('fetch failed'));
    await expect(boardTitle('b1', 'http://api:3000', 'tok')).resolves.toBe(
      null,
    );
  });
});
