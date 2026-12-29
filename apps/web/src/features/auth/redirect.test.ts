import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api';
import {
  homeRedirect,
  protectedRedirect,
  safeNext,
  sessionLostRedirect,
} from './redirect';

describe('safeNext', () => {
  it('keeps a path of this site', () => {
    expect(safeNext('/boards/123?x=1')).toBe('/boards/123?x=1');
  });

  it.each([
    '//evil.example',
    '/\t/evil.example',
    '/\n/evil.example',
    '/\r/evil.example',
    '/\\\\evil.example',
    '/\\evil.example',
    'https://evil.example',
    'javascript:alert(1)',
    'boards',
    '',
    null,
  ])('sends %s to the boards instead', (next) => {
    expect(safeNext(next)).toBe('/boards');
  });

  it('never goes back to the sign-in or sign-up page', () => {
    expect(safeNext('/login')).toBe('/boards');
    expect(safeNext('/signup?next=%2Fboards')).toBe('/boards');
    expect(safeNext('/reset-password')).toBe('/boards');
  });
});

describe('protectedRedirect', () => {
  it('sends a signed-out visitor to sign in, then back', () => {
    expect(protectedRedirect('/boards', '', false)).toBe(
      '/login?next=%2Fboards',
    );
    expect(protectedRedirect('/boards/42', '?q=1', false)).toBe(
      '/login?next=%2Fboards%2F42%3Fq%3D1',
    );
    expect(protectedRedirect('/account', '', false)).toBe(
      '/login?next=%2Faccount',
    );
    expect(protectedRedirect('/tasks', '', false)).toBe('/login?next=%2Ftasks');
  });

  it('lets a session through', () => {
    expect(protectedRedirect('/boards', '', true)).toBeNull();
  });

  it('leaves public pages alone', () => {
    expect(protectedRedirect('/', '', false)).toBeNull();
    expect(protectedRedirect('/login', '', false)).toBeNull();
    expect(protectedRedirect('/signup', '', false)).toBeNull();
    expect(protectedRedirect('/boardsx', '', false)).toBeNull();
    expect(protectedRedirect('/accounts', '', false)).toBeNull();
  });
});

describe('homeRedirect', () => {
  it('sends a signed-in visitor of the landing page to the boards', () => {
    expect(homeRedirect('/', true)).toBe('/boards');
  });

  it('shows the landing page to everyone else, and leaves other pages alone', () => {
    expect(homeRedirect('/', false)).toBeNull();
    expect(homeRedirect('/login', true)).toBeNull();
  });
});

describe('sessionLostRedirect', () => {
  const unauthorized = new ApiError(401, undefined);

  it('sends to sign in on a 401, then back to the page', () => {
    expect(sessionLostRedirect(unauthorized, '/boards', '?q=1')).toBe(
      '/login?next=%2Fboards%3Fq%3D1',
    );
  });

  it('stays put on the sign-in pages, where a 401 is a form error', () => {
    expect(sessionLostRedirect(unauthorized, '/login', '')).toBeNull();
    expect(sessionLostRedirect(unauthorized, '/signup', '')).toBeNull();
    expect(sessionLostRedirect(unauthorized, '/reset-password', '')).toBeNull();
    expect(sessionLostRedirect(unauthorized, '/invitation', '')).toBeNull();
  });

  it('ignores other errors', () => {
    expect(
      sessionLostRedirect(new ApiError(404, undefined), '/boards', ''),
    ).toBeNull();
    expect(sessionLostRedirect(new TypeError('x'), '/boards', '')).toBeNull();
  });
});
