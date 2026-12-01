import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';

describe('Database (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it('PrismaService is connected to the test database', async () => {
    const prisma = app.get(PrismaService);

    const [row] = await prisma.$queryRaw<
      { db: string }[]
    >`SELECT current_database() AS db`;

    expect(row.db).toBe('kanbase_test');
  });
});
