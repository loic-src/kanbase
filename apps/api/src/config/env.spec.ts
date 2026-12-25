import { validateEnv } from './env.js';

const required = {
  DATABASE_URL: 'postgresql://user:pass@localhost:5432/db',
  JWT_SECRET: 'a'.repeat(32),
};

describe('validateEnv', () => {
  it('applies defaults when optional variables are missing', () => {
    const env = validateEnv(required);

    expect(env.PORT).toBe(3000);
    expect(env.NODE_ENV).toBe('development');
    expect(env.CORS_ORIGIN).toBe('http://localhost:3001');
  });

  it('converts PORT from string to number', () => {
    expect(validateEnv({ ...required, PORT: '4000' }).PORT).toBe(4000);
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => validateEnv({ ...required, NODE_ENV: 'staging' })).toThrow(
      /NODE_ENV/,
    );
  });

  it('rejects a non-numeric PORT', () => {
    expect(() => validateEnv({ ...required, PORT: 'abc' })).toThrow(/PORT/);
  });

  it('requires DATABASE_URL', () => {
    expect(() => validateEnv({ ...required, DATABASE_URL: undefined })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('rejects a DATABASE_URL that is not a postgres URL', () => {
    expect(() =>
      validateEnv({ ...required, DATABASE_URL: 'mysql://localhost/db' }),
    ).toThrow(/DATABASE_URL/);
  });

  it.each([
    'kanbase.example',
    'https://kanbase.example/path',
    'https://kanbase.example?a=1',
    'https://kanbase.example:abc',
    'ftp://a.b',
    '',
  ])('rejects a CORS_ORIGIN the emails could not link to: "%s"', (origin) => {
    expect(() => validateEnv({ ...required, CORS_ORIGIN: origin })).toThrow(
      /CORS_ORIGIN/,
    );
  });

  // Browsers send it without: with a slash, CORS would never match.
  it.each(['http://localhost:3001', 'http://localhost:3001/'])(
    'reads the origin %s without its slash',
    (origin) => {
      expect(
        validateEnv({ ...required, CORS_ORIGIN: origin }).CORS_ORIGIN,
      ).toBe('http://localhost:3001');
    },
  );

  it('requires JWT_SECRET', () => {
    expect(() => validateEnv({ ...required, JWT_SECRET: undefined })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('rejects a JWT_SECRET shorter than 32 characters', () => {
    expect(() => validateEnv({ ...required, JWT_SECRET: 'too-short' })).toThrow(
      /JWT_SECRET/,
    );
  });

  it('leaves RELAY_SECRET unset by default: no relayed IP is trusted', () => {
    expect(validateEnv(required).RELAY_SECRET).toBeUndefined();
  });

  it('accepts a RELAY_SECRET of 32 characters or more', () => {
    const secret = 'r'.repeat(32);
    expect(
      validateEnv({ ...required, RELAY_SECRET: secret }).RELAY_SECRET,
    ).toBe(secret);
  });

  it('rejects a RELAY_SECRET shorter than 32 characters', () => {
    expect(() =>
      validateEnv({ ...required, RELAY_SECRET: 'too-short' }),
    ).toThrow(/RELAY_SECRET/);
  });

  it('accepts a Resend key with a sender, or neither', () => {
    expect(validateEnv(required).RESEND_API_KEY).toBeUndefined();
    expect(
      validateEnv({
        ...required,
        RESEND_API_KEY: 're_test',
        EMAIL_FROM: 'Kanbase <hello@example.com>',
      }).EMAIL_FROM,
    ).toBe('Kanbase <hello@example.com>');
  });

  it('rejects a Resend key without a sender, and the reverse', () => {
    expect(() =>
      validateEnv({ ...required, RESEND_API_KEY: 're_test' }),
    ).toThrow(/EMAIL_FROM/);
    expect(() =>
      validateEnv({ ...required, EMAIL_FROM: 'hello@example.com' }),
    ).toThrow(/RESEND_API_KEY/);
  });
});
