import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the real API and a dedicated database.
 * Run from the repo root with `npm run build && npm run test:e2e:web`:
 * both servers start from their builds.
 *
 * Ports 3100 (API), 3101 (web) and 3102 (emails), not the dev ones: locally, an already
 * running server is reused, and a dev API would write to the dev database.
 */
const CI = !!process.env.CI;
const API_PORT = 3100;
const WEB_PORT = 3101;
const MAIL_PORT = 3102;

// Tests write to this database: refuse anything not named *_test.
const DATABASE_URL =
  process.env.E2E_DATABASE_URL ??
  'postgresql://kanbase:kanbase@localhost:5432/kanbase_web_test';
const databaseName = new URL(DATABASE_URL).pathname.slice(1);
if (!databaseName.endsWith('_test')) {
  throw new Error(
    `Refusing to run e2e tests on "${databaseName}": its name must end with _test`,
  );
}

export default defineConfig({
  testDir: './e2e',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    // The app's default language; e2e/i18n.spec.ts covers the others.
    locale: 'en-US',
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    // Stands in for Resend: keeps the emails the API sends.
    {
      command: 'node e2e/mail-server.ts',
      url: `http://localhost:${MAIL_PORT}/emails`,
      reuseExistingServer: !CI,
      env: { PORT: String(MAIL_PORT) },
    },
    {
      // migrate deploy creates the database if it does not exist yet.
      command:
        'npm run db:deploy -w @kanbase/api && npm run start:prod -w @kanbase/api',
      cwd: '../..',
      url: `http://localhost:${API_PORT}/health`,
      reuseExistingServer: !CI,
      env: {
        NODE_ENV: 'test',
        PORT: String(API_PORT),
        CORS_ORIGIN: `http://localhost:${WEB_PORT}`,
        DATABASE_URL,
        // Test-only value, never used outside the test database.
        JWT_SECRET: 'test-only-jwt-secret-0123456789abcdef',
        RESEND_API_KEY: 'test-only-key',
        RESEND_API_URL: `http://localhost:${MAIL_PORT}`,
        EMAIL_FROM: 'Kanbase <test@example.com>',
      },
    },
    {
      command: `npm run start -w @kanbase/web -- -p ${WEB_PORT}`,
      cwd: '../..',
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: !CI,
      env: { API_URL: `http://localhost:${API_PORT}` },
    },
  ],
});
