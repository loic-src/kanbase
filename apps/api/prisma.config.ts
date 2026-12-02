import 'dotenv/config';
import { defineConfig } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  // Read with process.env (not env()) so that `prisma generate` works
  // without a database, e.g. on postinstall or in the Docker build.
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
