import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import {
  BoardDetailBody,
  createBoard,
  getBoard,
  UNKNOWN_ID,
} from './support/fixtures.js';

describe('Lists (e2e)', () => {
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
    board = await createBoard(ada);
  });

  afterAll(async () => {
    await app.close();
  });

  const titles = (b: BoardDetailBody) => b.lists.map((l) => l.title);

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post('/lists')
      .send({ boardId: board.id, title: 'x' })
      .expect(401);
  });

  describe('POST /lists', () => {
    it('appends the list after the last one by default', async () => {
      const res = await ada
        .post('/lists')
        .send({ boardId: board.id, title: 'Bloqué' })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        boardId: board.id,
        title: 'Bloqué',
        position: 4,
        color: 'TURQUOISE',
      });
      expect(titles(await getBoard(ada, board.id))).toEqual([
        'À faire',
        'En cours',
        'Terminé',
        'Bloqué',
      ]);
    });

    it('inserts the list at the given position', async () => {
      await ada
        .post('/lists')
        .send({ boardId: board.id, title: 'Idées', position: 0.5 })
        .expect(201);

      expect(titles(await getBoard(ada, board.id))[0]).toBe('Idées');
    });

    it("returns 404 for another user's board", async () => {
      const graceBoard = await createBoard(grace);

      await ada
        .post('/lists')
        .send({ boardId: graceBoard.id, title: 'Intrus' })
        .expect(404);

      expect(titles(await getBoard(grace, graceBoard.id))).not.toContain(
        'Intrus',
      );
    });

    it('returns 404 for an unknown board', async () => {
      await ada
        .post('/lists')
        .send({ boardId: UNKNOWN_ID, title: 'x' })
        .expect(404);
    });

    it.each([
      ['a missing title', (id: string) => ({ boardId: id })],
      ['an empty title', (id: string) => ({ boardId: id, title: ' ' })],
      ['a missing boardId', () => ({ title: 'x' })],
      ['a boardId that is not a UUID', () => ({ boardId: 'abc', title: 'x' })],
      [
        'a non-numeric position',
        (id: string) => ({ boardId: id, title: 'x', position: 'first' }),
      ],
    ])('returns 400 for %s', async (_label, body) => {
      await ada.post('/lists').send(body(board.id)).expect(400);
    });
  });

  describe('PATCH /lists/:id', () => {
    it('renames the list', async () => {
      const list = board.lists[0];

      const res = await ada
        .patch(`/lists/${list.id}`)
        .send({ title: 'Backlog' })
        .expect(200);

      expect(res.body).toEqual({
        id: list.id,
        boardId: board.id,
        title: 'Backlog',
        position: list.position,
        color: list.color,
      });
    });

    it('reorders the list by changing its position', async () => {
      const [todo, doing] = board.lists;
      // Move "Terminé" between "À faire" and "En cours".
      const done = board.lists[2];

      await ada
        .patch(`/lists/${done.id}`)
        .send({ position: (todo.position + doing.position) / 2 })
        .expect(200);

      expect(titles(await getBoard(ada, board.id))).toEqual([
        'À faire',
        'Terminé',
        'En cours',
      ]);
    });

    it('cannot move the list to another board', async () => {
      const other = await createBoard(ada, 'Autre');

      await ada
        .patch(`/lists/${board.lists[0].id}`)
        .send({ boardId: other.id })
        .expect(400);
    });

    it("returns 404 for another user's list and leaves it unchanged", async () => {
      const graceBoard = await createBoard(grace);

      await ada
        .patch(`/lists/${graceBoard.lists[0].id}`)
        .send({ title: 'Piraté' })
        .expect(404);

      expect(titles(await getBoard(grace, graceBoard.id))[0]).toBe('À faire');
    });

    it.each([
      ['a null title', { title: null }],
      ['a null position', { position: null }],
    ])('returns 400 for %s', async (_label, body) => {
      await ada.patch(`/lists/${board.lists[0].id}`).send(body).expect(400);
    });

    it('returns 404 for an unknown list', async () => {
      await ada.patch(`/lists/${UNKNOWN_ID}`).send({ title: 'x' }).expect(404);
    });
  });

  describe('DELETE /lists/:id', () => {
    it('deletes the list and its cards', async () => {
      const list = board.lists[0];
      await ada
        .post('/cards')
        .send({ listId: list.id, title: 'Carte' })
        .expect(201);

      await ada.delete(`/lists/${list.id}`).expect(204);

      expect(titles(await getBoard(ada, board.id))).toEqual([
        'En cours',
        'Terminé',
      ]);
    });

    it("returns 404 for another user's list and keeps it", async () => {
      const graceBoard = await createBoard(grace);

      await ada.delete(`/lists/${graceBoard.lists[0].id}`).expect(404);

      expect(await getBoard(grace, graceBoard.id)).toMatchObject({
        lists: { length: 3 },
      });
    });
  });
});
