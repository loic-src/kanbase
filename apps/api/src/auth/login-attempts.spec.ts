import { LoginAttempts } from './login-attempts.js';

const MINUTE = 60_000;

describe('LoginAttempts', () => {
  let now: number;
  let attempts: LoginAttempts;

  beforeEach(() => {
    now = 1_000_000;
    attempts = new LoginAttempts(() => now);
  });

  const fail = (times: number, key = 'ip:ada@example.com') => {
    for (let i = 0; i < times; i++) attempts.failed(key);
  };

  /** The wait before an attempt, which ends at once when let through. */
  const wait = (key: string) => {
    const seconds = attempts.begin(key);
    if (seconds === null) attempts.end(key);
    return seconds;
  };

  it('lets a key through until its fifth failure', () => {
    fail(4);
    expect(wait('ip:ada@example.com')).toBeNull();
    fail(1);
    expect(wait('ip:ada@example.com')).toBe(15 * 60);
  });

  it('says how long is left, in whole seconds', () => {
    fail(5);
    now += 14 * MINUTE + 30_500;
    expect(wait('ip:ada@example.com')).toBe(30);
  });

  it('lets the key through again once the block is over', () => {
    fail(5);
    now += 15 * MINUTE;
    expect(wait('ip:ada@example.com')).toBeNull();
    fail(4);
    expect(wait('ip:ada@example.com')).toBeNull();
  });

  it('forgets failures older than 15 minutes', () => {
    fail(4);
    now += 15 * MINUTE;
    fail(4);
    expect(wait('ip:ada@example.com')).toBeNull();
  });

  it('starts over after a success', () => {
    fail(4);
    attempts.succeeded('ip:ada@example.com');
    fail(4);
    expect(wait('ip:ada@example.com')).toBeNull();
  });

  it('lets no more than five through at once', () => {
    const key = 'ip:ada@example.com';
    for (let i = 0; i < 5; i++) expect(attempts.begin(key)).toBeNull();
    expect(attempts.begin(key)).toBe(1);

    attempts.end(key);
    expect(attempts.begin(key)).toBeNull();
  });

  it('counts past failures with the attempts under way', () => {
    const key = 'ip:ada@example.com';
    fail(4);
    expect(attempts.begin(key)).toBeNull();
    expect(attempts.begin(key)).toBe(1);
  });

  it('forgets an email whatever the IP, and no other email', () => {
    fail(5, '203.0.113.1:ada@example.com');
    fail(5, '2001:db8::1:ada@example.com');
    fail(5, '203.0.113.1:grace@example.com');

    attempts.forgetEmail('ada@example.com');

    expect(attempts.begin('203.0.113.1:ada@example.com')).toBeNull();
    expect(attempts.begin('2001:db8::1:ada@example.com')).toBeNull();
    expect(attempts.begin('203.0.113.1:grace@example.com')).toBe(15 * 60);
  });

  it('keeps each key apart', () => {
    fail(5, 'ip:ada@example.com');
    expect(wait('ip:grace@example.com')).toBeNull();
  });
});
