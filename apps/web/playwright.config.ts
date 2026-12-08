import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against the real API and a dedicated database.
 * Run from the repo root with `npm run build && npm run test:e2e:web`:
 * both servers start from their builds.
 *
 * Ports 3100 (API) and 3101 (web), not the dev ones: locally, an already
 * running server is reused, and a dev API would write to the dev database.
 */
const CI = !!process.env.CI;
const API_PORT = 3100;
const WEB_PORT = 3101;

export default defineConfig({
  testDir: './e2e',
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    trace: 'on-first-retry',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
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
        DATABASE_URL:
          process.env.E2E_DATABASE_URL ??
          'postgresql://kanbase:kanbase@localhost:5432/kanbase_web_test',
        // Test-only value, never used outside the test database.
        JWT_SECRET: 'test-only-jwt-secret-0123456789abcdef',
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
