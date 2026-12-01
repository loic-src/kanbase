import { execSync } from 'node:child_process';
import { ensureTestDatabase } from './test-database.js';
import { testEnv } from './test-env.js';

/**
 * Runs once before all e2e tests: creates the test database if needed,
 * then applies the migrations to it.
 */
export default async function setup(): Promise<void> {
  await ensureTestDatabase(testEnv.DATABASE_URL);
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, ...testEnv },
  });
}
