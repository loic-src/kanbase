import { INestApplication } from '@nestjs/common';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { changeBoards } from '../src/boards/board-access.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import {
  BoardDetailBody,
  createBoard,
  getBoard,
  shareBoard,
} from './support/fixtures.js';

/** Ada owns the board, Grace edits it. Strangers: see each resource's tests. */
describe('Board access (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let grace: TestAgent;
  let board: BoardDetailBody;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    board = await createBoard(ada, 'Shared');
    await shareBoard(app, board.id, 'grace@example.com');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('boards', () => {
    it('an editor finds the board among theirs, with their role and its members', async () => {
      const own = await createBoard(grace, 'Own');
      const unshared = await createBoard(ada, 'Unshared');

      const forGrace = await grace.get('/boards').expect(200);
      const forAda = await ada.get('/boards').expect(200);

      // The owner first.
      const both = [{ role: 'OWNER' }, { role: 'EDITOR' }];
      expect(forGrace.body).toMatchObject([
        { id: board.id, role: 'EDITOR', members: both },
        { id: own.id, role: 'OWNER', members: [{ role: 'OWNER' }] },
      ]);
      expect(forAda.body).toMatchObject([
        { id: board.id, role: 'OWNER', members: both },
        { id: unshared.id, role: 'OWNER', members: [{ role: 'OWNER' }] },
      ]);
    });

    it('an editor opens and changes the board', async () => {
      const opened = await grace.get(`/boards/${board.id}`).expect(200);
      const changed = await grace
        .patch(`/boards/${board.id}`)
        .send({ title: 'Ours' })
        .expect(200);

      expect(opened.body.role).toBe('EDITOR');
      expect(changed.body).toMatchObject({ title: 'Ours', role: 'EDITOR' });
      for (const { body } of [opened, changed])
        expect(body).not.toHaveProperty('userId');
      expect((await getBoard(ada, board.id)).title).toBe('Ours');
    });

    it('an editor cannot delete the board', async () => {
      await grace.delete(`/boards/${board.id}`).expect(403);

      await ada.get(`/boards/${board.id}`).expect(200);
    });

    it('a shared board leaves the color of my next board alone', async () => {
      const create = (agent: TestAgent, color?: string) =>
        agent.post('/boards').send({ title: 'x', color }).expect(201);
      await create(grace, 'ORANGE');
      const newer = await create(ada, 'BLUE');
      await shareBoard(app, newer.body.id, 'grace@example.com');

      const next = await create(grace);

      expect(next.body.color).toBe('VIOLET');
    });
  });

  describe('lists, cards and checklists', () => {
    type Ids = { board: string; list: string; card: string; item: string };
    let ids: Ids;

    beforeEach(async () => {
      const list = board.lists[0].id;
      const card = await ada
        .post('/cards')
        .send({ listId: list, title: 'Card' })
        .expect(201);
      const item = await ada
        .post(`/cards/${card.body.id}/checklist`)
        .send({ text: 'Item' })
        .expect(201);
      ids = { board: board.id, list, card: card.body.id, item: item.body.id };
    });

    const firstList = (detail: BoardDetailBody) => detail.lists[0];
    const cards = (detail: BoardDetailBody) => firstList(detail).cards;
    const texts = (detail: BoardDetailBody) =>
      cards(detail)[0].checklist.map(({ text }) => text);

    // What Grace sends, then what Ada reads on the board.
    it.each<
      [
        string,
        (ids: Ids) => ReturnType<TestAgent['get']>,
        number,
        (detail: BoardDetailBody) => unknown,
        unknown,
      ]
    >([
      [
        'add a list',
        ({ board: boardId }) =>
          grace.post('/lists').send({ boardId, title: 'New' }),
        201,
        ({ lists }) => lists.at(-1)!.title,
        'New',
      ],
      [
        'change a list',
        ({ list }) => grace.patch(`/lists/${list}`).send({ title: 'New' }),
        200,
        (detail) => firstList(detail).title,
        'New',
      ],
      [
        'delete a list',
        ({ list }) => grace.delete(`/lists/${list}`),
        204,
        ({ lists }) => lists.length,
        2,
      ],
      [
        'add a card',
        ({ list }) => grace.post('/cards').send({ listId: list, title: 'New' }),
        201,
        (detail) => cards(detail).map(({ title }) => title),
        ['Card', 'New'],
      ],
      [
        'change a card',
        ({ card }) => grace.patch(`/cards/${card}`).send({ title: 'New' }),
        200,
        (detail) => cards(detail).map(({ title }) => title),
        ['New'],
      ],
      [
        'delete a card',
        ({ card }) => grace.delete(`/cards/${card}`),
        204,
        cards,
        [],
      ],
      [
        'add a checklist item',
        ({ card }) =>
          grace.post(`/cards/${card}/checklist`).send({ text: 'New' }),
        201,
        texts,
        ['Item', 'New'],
      ],
      [
        'change a checklist item',
        ({ item }) => grace.patch(`/checklist/${item}`).send({ text: 'New' }),
        200,
        texts,
        ['New'],
      ],
      [
        'delete a checklist item',
        ({ item }) => grace.delete(`/checklist/${item}`),
        204,
        texts,
        [],
      ],
    ])('an editor can %s', async (_, send, status, read, expected) => {
      await send(ids).expect(status);

      expect(read(await getBoard(ada, board.id))).toEqual(expected);
    });

    it('an editor moves a card to a board of their own', async () => {
      const own = await createBoard(grace, 'Own');

      await grace
        .patch(`/cards/${ids.card}`)
        .send({ listId: own.lists[0].id })
        .expect(200);

      expect(cards(await getBoard(ada, board.id))).toEqual([]);
      expect(cards(await getBoard(grace, own.id))).toMatchObject([
        { id: ids.card },
      ]);
    });

    it("an editor cannot reach the owner's other boards", async () => {
      const unshared = await createBoard(ada, 'Unshared');
      const listId = unshared.lists[0].id;

      await grace.patch(`/cards/${ids.card}`).send({ listId }).expect(404);
      await grace
        .post('/cards')
        .send({ listId, title: 'Intruder' })
        .expect(404);

      expect(cards(await getBoard(ada, unshared.id))).toEqual([]);
      expect(cards(await getBoard(ada, board.id))).toMatchObject([
        { id: ids.card },
      ]);
    });

    it.each<[string, () => ReturnType<TestAgent['get']>]>([
      [
        'changed',
        () => grace.patch(`/cards/${ids.card}`).send({ title: 'Late' }),
      ],
      ['deleted', () => grace.delete(`/cards/${ids.card}`)],
      [
        'added to',
        () => grace.post(`/cards/${ids.card}/checklist`).send({ text: 'Late' }),
      ],
    ])(
      'a card leaving for an unshared board cannot be %s meanwhile',
      async (_, send) => {
        const prisma = app.get(PrismaService);
        const unshared = await createBoard(ada, 'Unshared');
        const waiting = async () => {
          const [{ count }] = await prisma.$queryRaw<[{ count: bigint }]>`
            SELECT count(*) FROM pg_stat_activity
            WHERE datname = current_database() AND wait_event_type = 'Lock'`;
          return count > 0n;
        };

        const late = await prisma.$transaction(async (tx) => {
          await changeBoards(tx, board.id, unshared.id);
          await tx.card.update({
            where: { id: ids.card },
            data: { listId: unshared.lists[0].id },
          });
          // The card is still on the shared board for Grace's request, which
          // then waits for this move to end.
          const answer = send().then(({ status }) => status);
          await vi.waitUntil(waiting, { timeout: 3000 });
          return { answer };
        });

        expect(await late.answer).toBe(404);
        expect(cards(await getBoard(ada, unshared.id))).toMatchObject([
          { title: 'Card', checklist: [{ text: 'Item' }] },
        ]);
      },
    );
  });
});
