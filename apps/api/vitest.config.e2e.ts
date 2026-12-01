import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

/** Test database; CI overrides it with TEST_DATABASE_URL. */
const testDatabaseUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://kanbase:kanbase@localhost:5432/kanbase_test';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  // SWC emits decorator metadata, which NestJS dependency injection needs.
  plugins: [swc.vite({ module: { type: 'es6' } })],
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    globalSetup: ['test/support/global-setup.ts'],
    // Test files share one database: run them one after another.
    fileParallelism: false,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl,
    },
  },
});
