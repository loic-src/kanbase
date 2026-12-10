import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard } from './support/fixtures.js';
import { backfill } from './support/migration.js';

// The second replays the first: the API still online during the first
// deploy wrote MEDIUM again.
const MIGRATIONS = [
  '20261212000000_card_priority_optional',
  '20261213000000_card_priority_refill',
];

describe('Optional priority migration (e2e)', () => {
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
    '%s clears MEDIUM, the default nobody chose, and keeps HIGH and LOW',
    async (migration) => {
      const board = await createBoard(await signUp(app));
      const listId = board.lists[0].id;
      for (const [position, priority] of [
        [1, 'HIGH'],
        [2, 'MEDIUM'],
        [3, 'LOW'],
      ] as const) {
        await prisma.card.create({
          data: { listId, title: priority, position, priority },
        });
      }

      for (const statement of backfill(migration)) {
        await prisma.$executeRawUnsafe(statement);
      }

      const cards = await prisma.card.findMany({
        orderBy: { position: 'asc' },
      });
      expect(cards.map((card) => card.priority)).toEqual(['HIGH', null, 'LOW']);
    },
  );

  it('leaves a new card without a priority', async () => {
    const board = await createBoard(await signUp(app));

    const card = await prisma.card.create({
      data: { listId: board.lists[0].id, title: 'Nouvelle', position: 1 },
    });

    expect(card.priority).toBeNull();
  });
});
