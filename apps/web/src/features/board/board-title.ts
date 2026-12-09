import { SESSION_COOKIE } from '../auth/session-cookie';

/**
 * A board's title for its tab (server side, generateMetadata): asked to the
 * API with the visitor's session cookie. Nothing without a session, for a
 * board that is not theirs, or when the API cannot answer: the tab then
 * keeps the app's name, and the page says what went wrong.
 */
export async function boardTitle(
  id: string,
  apiBase: string,
  token: string | undefined,
): Promise<string | null> {
  if (!token) return null;
  const url = new URL(apiBase);
  url.pathname = `${url.pathname.replace(/\/$/, '')}/boards/${encodeURIComponent(id)}`;
  try {
    const response = await fetch(url, {
      headers: { cookie: `${SESSION_COOKIE}=${token}` },
      cache: 'no-store',
    });
    if (!response.ok) return null;
    const board = (await response.json()) as { title?: unknown };
    return typeof board.title === 'string' ? board.title : null;
  } catch {
    return null;
  }
}
