import { describe, expect, it } from 'vitest';
import { upstreamHeaders, upstreamUrl } from './api-proxy';

describe('upstreamUrl', () => {
  const base = 'https://api.example.com';

  it.each([
    ['/api/health', '/health'],
    ['/api/boards/3f0c?x=1&y=%20a', '/boards/3f0c?x=1&y=%20a'],
    ['/api/cards/a%2Fb', '/cards/a%2Fb'],
    ['/api', '/'],
    ['/api/', '/'],
  ])('maps %s to %s', (path, expected) => {
    const url = upstreamUrl(new URL(path, 'https://kanbase.app'), base);
    expect(url.origin).toBe(base);
    expect(url.pathname + url.search).toBe(expected);
  });

  it('keeps a path prefix of the API base', () => {
    const url = upstreamUrl(
      new URL('/api/health', 'https://kanbase.app'),
      'https://example.com/v1',
    );
    expect(url.href).toBe('https://example.com/v1/health');
  });
});

describe('upstreamHeaders', () => {
  it('sends x-real-ip as the only forwarded address', () => {
    const headers = upstreamHeaders(
      new Headers({
        'x-real-ip': '203.0.113.7',
        'x-forwarded-for': '1.2.3.4, 203.0.113.7',
      }),
    );
    expect(headers.get('x-forwarded-for')).toBe('203.0.113.7');
  });

  it('falls back to the first x-forwarded-for address', () => {
    const headers = upstreamHeaders(
      new Headers({ 'x-forwarded-for': ' 198.51.100.2 , 10.0.0.1' }),
    );
    expect(headers.get('x-forwarded-for')).toBe('198.51.100.2');
  });

  it('sends no x-forwarded-for when the client address is unknown', () => {
    expect(upstreamHeaders(new Headers()).has('x-forwarded-for')).toBe(false);
  });

  it('keeps the cookie and content type, but not the host', () => {
    const headers = upstreamHeaders(
      new Headers({
        cookie: 'access_token=abc',
        'content-type': 'application/json',
        host: 'kanbase.app',
      }),
    );
    expect(headers.get('cookie')).toBe('access_token=abc');
    expect(headers.get('content-type')).toBe('application/json');
    expect(headers.has('host')).toBe(false);
  });

  const SECRET = 'relay-secret-0123456789abcdef-0123';

  it('vouches for the client IP with the relay secret', () => {
    const headers = upstreamHeaders(
      new Headers({ 'x-real-ip': '203.0.113.7' }),
      SECRET,
    );
    expect(headers.get('x-kanbase-relay')).toBe(SECRET);
    expect(headers.get('x-kanbase-client-ip')).toBe('203.0.113.7');
  });

  it('vouches for nothing without a secret, or without a client address', () => {
    const noSecret = upstreamHeaders(
      new Headers({ 'x-real-ip': '203.0.113.7' }),
    );
    expect(noSecret.has('x-kanbase-relay')).toBe(false);
    expect(noSecret.has('x-kanbase-client-ip')).toBe(false);
    const noAddress = upstreamHeaders(new Headers(), SECRET);
    expect(noAddress.has('x-kanbase-relay')).toBe(false);
  });

  it('never passes on the relay headers a client sent itself', () => {
    const forged = new Headers({
      'x-kanbase-relay': 'guessed',
      'x-kanbase-client-ip': '192.0.2.1',
    });
    const headers = upstreamHeaders(forged);
    expect(headers.has('x-kanbase-relay')).toBe(false);
    expect(headers.has('x-kanbase-client-ip')).toBe(false);
  });
});
