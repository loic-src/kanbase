import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard } from './support/fixtures.js';
import { backfill } from './support/migration.js';

/** When the column was added, then again when the front started to read it. */
const MIGRATIONS = [
  '20261230000000_list_done',
  '20261231000000_list_done_refill',
];

describe('List done backfill (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it.each(MIGRATIONS)(
    '%s marks the lists with the default last title, and no other',
    async (migration) => {
      const { id: boardId } = await createBoard(await signUp(app));
      await prisma.list.deleteMany();
      const titles = ['Terminé', 'Done', 'À faire', 'done', 'Terminé en 2025'];
      await prisma.list.createMany({
        data: titles.map((title, position) => ({ boardId, title, position })),
      });

      for (const statement of backfill(migration)) {
        await prisma.$executeRawUnsafe(statement);
      }

      const done = await prisma.list.findMany({
        where: { done: true },
        orderBy: { position: 'asc' },
      });
      expect(done.map(({ title }) => title)).toEqual(['Terminé', 'Done']);
    },
  );
});
