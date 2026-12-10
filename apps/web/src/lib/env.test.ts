import { describe, expect, it, vi } from 'vitest';
import { apiUrl, relaySecret } from './env';

describe('apiUrl', () => {
  it('reads API_URL without a trailing slash', () => {
    vi.stubEnv('API_URL', 'https://api.example.com/');
    expect(apiUrl()).toBe('https://api.example.com');
  });

  it('defaults to the local API outside production', () => {
    vi.stubEnv('API_URL', '');
    vi.stubEnv('NODE_ENV', 'development');
    expect(apiUrl()).toBe('http://localhost:3000');
  });

  it('throws in production when API_URL is missing', () => {
    vi.stubEnv('API_URL', '');
    vi.stubEnv('NODE_ENV', 'production');
    expect(() => apiUrl()).toThrow('API_URL');
  });
});

describe('relaySecret', () => {
  it('reads RELAY_SECRET', () => {
    vi.stubEnv('RELAY_SECRET', ' relay-secret-0123456789abcdef-0123 ');
    expect(relaySecret()).toBe('relay-secret-0123456789abcdef-0123');
  });

  it('is undefined when RELAY_SECRET is not set', () => {
    vi.stubEnv('RELAY_SECRET', '');
    expect(relaySecret()).toBeUndefined();
  });
});
