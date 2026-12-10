import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard } from './support/fixtures.js';
import { backfill } from './support/migration.js';

const paragraph = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

describe('Rich text description migrations (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await resetDb(app);
    // The Markdown column, dropped by drop_card_description: back for the
    // test, as the backfills found it.
    await prisma.$executeRawUnsafe(
      'ALTER TABLE "Card" ADD COLUMN "description" TEXT',
    );
  });

  afterEach(async () => {
    await prisma.$executeRawUnsafe(
      'ALTER TABLE "Card" DROP COLUMN IF EXISTS "description"',
    );
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    '20261214000000_card_description_doc',
    '20261215000000_card_description_refill',
  ])(
    '%s turns each Markdown line into a paragraph of plain text, and leaves the rest',
    async (migration) => {
      const board = await createBoard(await signUp(app));
      const listId = board.lists[0].id;
      const kept = { type: 'doc', content: [paragraph('Déjà là')] };
      const rows = [
        {
          title: 'Markdown',
          markdown: '## Contexte\n\n- point **important**\n',
        },
        { title: 'Aucune', markdown: null },
        { title: 'Blanche', markdown: '  \n ' },
        { title: 'Déjà', markdown: 'Ancien', description: kept },
      ];
      for (const [position, { markdown, ...row }] of rows.entries()) {
        const card = await prisma.card.create({
          data: { listId, position, ...row },
        });
        await prisma.$executeRaw`UPDATE "Card" SET "description" = ${markdown} WHERE "id" = ${card.id}::uuid`;
      }

      for (const statement of backfill(migration)) {
        await prisma.$executeRawUnsafe(statement);
      }

      const cards = await prisma.card.findMany({
        orderBy: { position: 'asc' },
      });
      expect(cards.map((card) => card.description)).toEqual([
        {
          type: 'doc',
          content: [
            paragraph('## Contexte'),
            paragraph('- point **important**'),
          ],
        },
        null,
        null,
        kept,
      ]);
    },
  );
});
