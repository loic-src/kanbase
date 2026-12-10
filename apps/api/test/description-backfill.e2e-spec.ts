import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard } from './support/fixtures.js';
import { backfill } from './support/migration.js';

const MIGRATION = '20261214000000_card_description_doc';

const paragraph = (text: string) => ({
  type: 'paragraph',
  content: [{ type: 'text', text }],
});

describe('Rich text description migration (e2e)', () => {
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

  it('turns each Markdown line into a paragraph of plain text, and leaves the rest', async () => {
    const board = await createBoard(await signUp(app));
    const listId = board.lists[0].id;
    const kept = { type: 'doc', content: [paragraph('Déjà là')] };
    const rows = [
      {
        title: 'Markdown',
        legacyDescription: '## Contexte\n\n- point **important**\n',
      },
      { title: 'Aucune', legacyDescription: null },
      { title: 'Blanche', legacyDescription: '  \n ' },
      { title: 'Déjà', legacyDescription: 'Ancien', description: kept },
    ];
    for (const [position, row] of rows.entries()) {
      await prisma.card.create({ data: { listId, position, ...row } });
    }

    for (const statement of backfill(MIGRATION)) {
      await prisma.$executeRawUnsafe(statement);
    }

    const cards = await prisma.card.findMany({ orderBy: { position: 'asc' } });
    expect(cards.map((card) => card.description)).toEqual([
      {
        type: 'doc',
        content: [paragraph('## Contexte'), paragraph('- point **important**')],
      },
      null,
      null,
      kept,
    ]);
  });
});
