import { defineConfig } from '@playwright/test';
import base from './playwright.config';

/**
 * The landing page's screenshots (`npm run screenshots`, after
 * `npm run build`): the same servers and test database as the e2e tests,
 * but run on demand, never with them.
 */
export default defineConfig({
  ...base,
  testDir: './screenshots',
  retries: 0,
  reporter: 'list',
});
