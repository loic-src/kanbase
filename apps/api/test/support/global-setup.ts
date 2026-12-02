import { execSync } from 'node:child_process';

/** Applies migrations to the test database once, before all e2e tests. */
export default function setup(): void {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL },
  });
}
