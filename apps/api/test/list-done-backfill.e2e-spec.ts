import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard } from './support/fixtures.js';
import { backfill } from './support/migration.js';

describe('List done backfill (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('marks the lists with the default last title, and no other', async () => {
    const { id: boardId } = await createBoard(await signUp(app));
    await prisma.list.deleteMany();
    const titles = ['Terminé', 'Done', 'À faire', 'done', 'Terminé en 2025'];
    await prisma.list.createMany({
      data: titles.map((title, position) => ({ boardId, title, position })),
    });

    for (const statement of backfill('20261230000000_list_done')) {
      await prisma.$executeRawUnsafe(statement);
    }

    const done = await prisma.list.findMany({
      where: { done: true },
      orderBy: { position: 'asc' },
    });
    expect(done.map(({ title }) => title)).toEqual(['Terminé', 'Done']);
  });
});
