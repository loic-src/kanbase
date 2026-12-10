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

  it('lets a key through until its fifth failure', () => {
    fail(4);
    expect(attempts.retryAfter('ip:ada@example.com')).toBeNull();
    fail(1);
    expect(attempts.retryAfter('ip:ada@example.com')).toBe(15 * 60);
  });

  it('says how long is left, in whole seconds', () => {
    fail(5);
    now += 14 * MINUTE + 30_500;
    expect(attempts.retryAfter('ip:ada@example.com')).toBe(30);
  });

  it('lets the key through again once the block is over', () => {
    fail(5);
    now += 15 * MINUTE;
    expect(attempts.retryAfter('ip:ada@example.com')).toBeNull();
    fail(4);
    expect(attempts.retryAfter('ip:ada@example.com')).toBeNull();
  });

  it('forgets failures older than 15 minutes', () => {
    fail(4);
    now += 15 * MINUTE;
    fail(4);
    expect(attempts.retryAfter('ip:ada@example.com')).toBeNull();
  });

  it('starts over after a success', () => {
    fail(4);
    attempts.succeeded('ip:ada@example.com');
    fail(4);
    expect(attempts.retryAfter('ip:ada@example.com')).toBeNull();
  });

  it('keeps each key apart', () => {
    fail(5, 'ip:ada@example.com');
    expect(attempts.retryAfter('ip:grace@example.com')).toBeNull();
  });
});
