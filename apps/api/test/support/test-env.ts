/**
 * Environment of the e2e tests, shared by vitest.config.e2e.ts (test workers)
 * and global-setup.ts (migrations): Vitest's test.env does not reach the
 * global setup. CI overrides the database with TEST_DATABASE_URL.
 */
export const testEnv = {
  NODE_ENV: 'test',
  DATABASE_URL:
    process.env.TEST_DATABASE_URL ??
    'postgresql://kanbase:kanbase@localhost:5432/kanbase_test',
  // Test-only value, never used outside the test database.
  JWT_SECRET: 'test-only-jwt-secret-0123456789abcdef',
  // Test-only value: what the web app's relay sends to vouch for an IP.
  RELAY_SECRET: 'test-only-relay-secret-0123456789abcdef',
};
