import { readFileSync } from 'node:fs';
import { COLORS } from '@kanbase/shared';
import { INestApplication } from '@nestjs/common';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

/**
 * The migrations that fill in the colours shown by the front's old rules:
 * when the columns were added, then again when the front started to read
 * them (lists and boards created or moved in between).
 */
const MIGRATIONS = [
  '20261210000000_list_board_color',
  '20261211000000_refill_colors',
];

/** A migration's statements after its `-- Backfill` line. */
function backfill(migration: string): string[] {
  const sql = readFileSync(
    new URL(`../prisma/migrations/${migration}/migration.sql`, import.meta.url),
    'utf8',
  );
  const [, after] = sql.split(/^-- Backfill.*$/m);
  return after
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

/** The colour the front gave a board before it was stored (boardHue() - 1). */
function legacyHue(id: string): number {
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return sum % 8;
}

describe('Colour backfill (e2e)', () => {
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
    '%s gives lists and boards the colours they showed before',
    async (migration) => {
      await signUp(app);
      const { id: userId } = await prisma.user.findFirstOrThrow();
      const first = '11111111-1111-4111-8111-111111111111';
      const second = '0f0e0d0c-0b0a-4908-8706-050403020100';
      for (const id of [first, second]) {
        await prisma.board.create({ data: { id, userId, title: id } });
      }
      // Two lists share position 3: the id breaks the tie.
      const positions = [10, 1, 3, 1.5, 3];
      for (const [index, position] of positions.entries()) {
        await prisma.list.create({
          data: { boardId: first, title: `L${index}`, position },
        });
      }
      for (const position of [2, 1]) {
        await prisma.list.create({
          data: { boardId: second, title: `M${position}`, position },
        });
      }
      await prisma.list.updateMany({ data: { color: 'GRAY' } });
      await prisma.board.updateMany({ data: { color: 'GRAY' } });

      for (const statement of backfill(migration)) {
        await prisma.$executeRawUnsafe(statement);
      }

      const colours = async (boardId: string) =>
        (
          await prisma.list.findMany({
            where: { boardId },
            orderBy: [{ position: 'asc' }, { id: 'asc' }],
          })
        ).map((list) => list.color);
      expect(await colours(first)).toEqual([
        'TURQUOISE',
        'RED',
        'ORANGE',
        'TURQUOISE',
        'RED',
      ]);
      expect(await colours(second)).toEqual(['TURQUOISE', 'RED']);

      const boards = await prisma.board.findMany();
      for (const board of boards) {
        expect(board.color).toBe(COLORS[legacyHue(board.id)]);
      }
      // The two ids don't fall on the same hue: the test tells them apart.
      expect(legacyHue(first)).not.toBe(legacyHue(second));
    },
  );
});
