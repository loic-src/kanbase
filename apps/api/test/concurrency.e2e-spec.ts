import { INestApplication } from '@nestjs/common';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { lockUser } from '../src/auth/lock-user.js';
import { CardsService } from '../src/cards/cards.service.js';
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

/** Two tabs, or a phone and a computer, on the same board. */
describe('Requests crossing each other (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let board: BoardDetailBody;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
    board = await createBoard(ada);
  });

  afterAll(async () => {
    await app.close();
  });

  const listId = () => board.lists[0]!.id;
  const addCard = async (title: string) =>
    (await ada.post('/cards').send({ listId: listId(), title }).expect(201))
      .body as { id: string; position: number };
  const addItem = async (cardId: string, text: string) =>
    (await ada.post(`/cards/${cardId}/checklist`).send({ text }).expect(201))
      .body as { id: string; position: number };

  it.each([
    ['card', async () => `/cards/${(await addCard('a')).id}`],
    ['list', () => Promise.resolve(`/lists/${listId()}`)],
    ['board', () => Promise.resolve(`/boards/${board.id}`)],
    [
      'checklist item',
      async () =>
        `/checklist/${(await addItem((await addCard('a')).id, 'i')).id}`,
    ],
  ])(
    'a %s deleted several times at once is gone, never a 500',
    async (_, make) => {
      const path = await make();

      const answers = await Promise.all(
        Array.from({ length: 8 }, () => ada.delete(path)),
      );

      const statuses = answers.map(({ status }) => status);
      expect(statuses).toContain(204);
      expect(statuses.filter((s) => s !== 204 && s !== 404)).toEqual([]);
    },
  );

  it('a card is assigned to someone whose account is locked meanwhile', async () => {
    await signUp(app, 'grace@example.com');
    const graceId = await shareBoard(app, board.id, 'grace@example.com');
    const { id } = await addCard('a');

    // As when Grace opens her invitation: her account, then the board. Waiting
    // for her account with the board locked would block both requests.
    await app.get(PrismaService).$transaction(async (tx) => {
      await lockUser(tx, graceId);
      await ada
        .patch(`/cards/${id}`)
        .send({ assigneeIds: [graceId] })
        .timeout(3000)
        .expect(200);
    });
  });

  it('adding to a list being deleted works or answers 404', async () => {
    const answers = await Promise.all([
      ...Array.from({ length: 6 }, () =>
        ada.post('/cards').send({ listId: listId(), title: 'a' }),
      ),
      ada.delete(`/lists/${listId()}`),
      ...Array.from({ length: 6 }, () =>
        ada.post('/cards').send({ listId: listId(), title: 'a' }),
      ),
    ]);

    expect(
      answers
        .map(({ status }) => status)
        .filter((s) => ![201, 204, 404].includes(s)),
    ).toEqual([]);
  });

  it('cards, lists and checklist items added at once each get their place', async () => {
    const card = await addCard('first');
    const names = Array.from({ length: 6 }, (_, i) => `n${i}`);

    await Promise.all([
      ...names.map((title) => addCard(title)),
      ...names.map((text) => addItem(card.id, text)),
      ...names.map((title) =>
        ada.post('/lists').send({ boardId: board.id, title }).expect(201),
      ),
    ]);

    const { lists } = await getBoard(ada, board.id);
    const cards = lists[0]!.cards;
    const checklist = cards.find(({ id }) => id === card.id)!.checklist;
    for (const [items, count] of [
      [lists, 9],
      [cards, 7],
      [checklist, 6],
    ] as const)
      expect(new Set(items.map(({ position }) => position)).size).toBe(count);
  });

  it('cards moved at once to the bottom of a list each get their place', async () => {
    const cards = await Promise.all(['a', 'b', 'c', 'd'].map(addCard));
    const target = board.lists[1]!.id;

    await Promise.all(
      cards.map(({ id }) =>
        ada.patch(`/cards/${id}`).send({ listId: target }).expect(200),
      ),
    );

    const moved = (await getBoard(ada, board.id)).lists[1]!.cards;
    expect(new Set(moved.map(({ position }) => position)).size).toBe(4);
  });

  const put = async (list: number, title: string, position: number) =>
    (
      await ada
        .post('/cards')
        .send({ listId: board.lists[list]!.id, title, position })
        .expect(201)
    ).body as { id: string };
  const move = (id: string, body: object) =>
    ada.patch(`/cards/${id}`).send(body);

  it('a card changed while it goes to another board is changed there', async () => {
    const { id } = await put(0, 'moving', 1);
    const other = await createBoard(ada, 'Other');
    await move(id, { listId: other.lists[0]!.id }).expect(200);
    const version = async (boardId: string) =>
      (await ada.get(`/boards/${boardId}/version`).expect(200)).body
        .version as number;
    const before = await version(board.id);
    // As the other tab's request read it, just before the move.
    vi.spyOn(app.get(CardsService), 'boardOf').mockResolvedValueOnce(board.id);

    await move(id, { title: 'moved' }).expect(200);

    expect(await version(board.id)).toBe(before);
    expect(await version(other.id)).toBe(2);
  });

  it('moves of lists and changes of cards at once all go through', async () => {
    const cards = await Promise.all(
      Array.from({ length: 10 }, (_, i) => addCard(`c${i}`)),
    );

    const answers = await Promise.all(
      cards.flatMap(({ id }, i) => [
        ada
          .patch(`/lists/${board.lists[i % 3]!.id}`)
          .send({ position: i + 0.5 }),
        ada.post('/cards').send({ listId: listId(), title: `n${i}` }),
        move(id, { listId: board.lists[i % 3]!.id, position: i }),
      ]),
    );

    expect(answers.filter(({ status }) => status >= 300)).toEqual([]);
  });

  it('cards crossing between two crowded lists both arrive', async () => {
    const [left, right] = [board.lists[0]!.id, board.lists[1]!.id];
    // Exactly where each lands: both lists are numbered again.
    for (const list of [0, 1])
      for (let i = 0; i < 20; i++) await put(list, `c${i}`, i + 1);
    for (let round = 0; round < 15; round++) {
      const { lists } = await getBoard(ada, board.id);
      const a = lists[0]!.cards.at(-1)!;
      const b = lists[1]!.cards.at(-1)!;

      const answers = await Promise.all([
        move(a.id, { listId: right, position: lists[1]!.cards[0]!.position }),
        move(b.id, { listId: left, position: lists[0]!.cards[0]!.position }),
      ]);

      expect(answers.map(({ status }) => status)).toEqual([200, 200]);
    }
  });
});

describe('Dropping again and again in the same place (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let board: BoardDetailBody;

  beforeAll(async () => {
    app = await createTestApp();
    await resetDb(app);
    ada = await signUp(app);
    board = await createBoard(ada);
  });

  afterAll(async () => {
    await app.close();
  });

  type Placed = { id: string; position: number };
  const lists = async () => (await getBoard(ada, board.id)).lists;
  const listId = () => board.lists[0]!.id;
  const card = async (title: string) =>
    (await ada.post('/cards').send({ listId: listId(), title })).body as Placed;

  // Each drop halves the gap: past fifty, two numbers have no room between.
  it.each([
    [
      'cards',
      async () => {
        for (const title of ['a', 'b', 'c']) await card(title);
      },
      async (): Promise<Placed[]> => (await lists())[0]!.cards,
      '/cards',
    ],
    [
      'lists',
      () => Promise.resolve(),
      async (): Promise<Placed[]> => lists(),
      '/lists',
    ],
    [
      'checklist items',
      async () => {
        const { id } = await card('with items');
        for (const text of ['a', 'b', 'c'])
          await ada.post(`/cards/${id}/checklist`).send({ text }).expect(201);
      },
      async (): Promise<Placed[]> =>
        (await lists()).flatMap(({ cards }) =>
          cards.flatMap(({ checklist }) => checklist),
        ),
      '/checklist',
    ],
  ])(
    '%s keep landing where they are dropped',
    async (_, prepare, read, path) => {
      await prepare();
      for (let drop = 0; drop < 70; drop++) {
        const [first, second, third] = await read();
        await ada
          .patch(`${path}/${third!.id}`)
          .send({ position: (first!.position + second!.position) / 2 })
          .expect(200);

        const after = await read();
        expect(after.slice(0, 3).map(({ id }) => id)).toEqual([
          first!.id,
          third!.id,
          second!.id,
        ]);
      }
    },
  );
});
