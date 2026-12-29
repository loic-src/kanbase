import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import {
  BoardDetailBody,
  createBoard,
  getBoard,
  shareBoard,
  UNKNOWN_ID,
} from './support/fixtures.js';

/** A rich text of one paragraph, as the editor writes it. */
const doc = (...texts: object[]) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: texts }],
});
const CONTEXT = {
  type: 'doc',
  content: [
    {
      type: 'heading',
      attrs: { level: 3 },
      content: [{ type: 'text', text: 'Context' }],
    },
    {
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [
            {
              type: 'paragraph',
              content: [
                { type: 'text', text: 'point ' },
                { type: 'text', text: 'important', marks: [{ type: 'bold' }] },
              ],
            },
          ],
        },
      ],
    },
  ],
};

describe('Cards (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let grace: TestAgent;
  let board: BoardDetailBody;
  let todoId: string;
  let doingId: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    board = await createBoard(ada);
    [todoId, doingId] = board.lists.map((l) => l.id);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createCard(listId: string, title: string, agent = ada) {
    const res = await agent.post('/cards').send({ listId, title }).expect(201);
    return res.body as { id: string; position: number; listId: string };
  }

  async function cardTitles(listIndex: number, agent = ada, id = board.id) {
    const detail = await getBoard(agent, id);
    return detail.lists[listIndex].cards.map((c) => c.title);
  }

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post('/cards')
      .send({ listId: todoId, title: 'x' })
      .expect(401);
  });

  describe('POST /cards', () => {
    it('creates a card at the bottom of the list with default values', async () => {
      await createCard(todoId, 'First');

      const res = await ada
        .post('/cards')
        .send({ listId: todoId, title: 'Second' })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        listId: todoId,
        title: 'Second',
        description: null,
        priority: null,
        dueDate: null,
        position: 2,
        archived: false,
        assigneeIds: [],
      });
      expect(await cardTitles(0)).toEqual(['First', 'Second']);
    });

    it("returns 404 for another user's list", async () => {
      const graceBoard = await createBoard(grace);

      await ada
        .post('/cards')
        .send({ listId: graceBoard.lists[0].id, title: 'Intruder' })
        .expect(404);

      expect(await cardTitles(0, grace, graceBoard.id)).toEqual([]);
    });

    it('returns 404 for an unknown list', async () => {
      await ada
        .post('/cards')
        .send({ listId: UNKNOWN_ID, title: 'x' })
        .expect(404);
    });

    it.each([
      ['a missing title', { title: undefined }],
      ['an empty title', { title: '  ' }],
      ['a title over 200 characters', { title: 'x'.repeat(201) }],
      ['a listId that is not a UUID', { listId: 'abc' }],
    ])('returns 400 for %s', async (_label, override) => {
      await ada
        .post('/cards')
        .send({ listId: todoId, title: 'x', ...override })
        .expect(400);
    });
  });

  describe('PATCH /cards/:id', () => {
    it('edits title, description, priority and due date', async () => {
      const card = await createCard(todoId, 'Draft');

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({
          title: 'Write the specs',
          description: CONTEXT,
          priority: 'HIGH',
          dueDate: '2026-12-24T00:00:00.000Z',
        })
        .expect(200);

      expect(res.body).toMatchObject({
        id: card.id,
        title: 'Write the specs',
        description: CONTEXT,
        priority: 'HIGH',
        dueDate: '2026-12-24T00:00:00.000Z',
      });
      const detail = await getBoard(ada, board.id);
      expect(detail.lists[0].cards[0]).toMatchObject({ description: CONTEXT });
    });

    it('clears the priority with null', async () => {
      const card = await createCard(todoId, 'Card');
      await ada
        .patch(`/cards/${card.id}`)
        .send({ priority: 'HIGH' })
        .expect(200);

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({ priority: null })
        .expect(200);

      expect(res.body.priority).toBeNull();
    });

    it('keeps the priority when the body leaves it out', async () => {
      const card = await createCard(todoId, 'Card');
      await ada
        .patch(`/cards/${card.id}`)
        .send({ priority: 'LOW' })
        .expect(200);

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({ title: 'Other' })
        .expect(200);

      expect(res.body.priority).toBe('LOW');
    });

    it('clears the description and due date with null', async () => {
      const card = await createCard(todoId, 'Card');
      await ada
        .patch(`/cards/${card.id}`)
        .send({
          description: doc({ type: 'text', text: 'text' }),
          dueDate: '2026-12-24T00:00:00.000Z',
        })
        .expect(200);

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({ description: null, dueDate: null })
        .expect(200);

      expect(res.body).toMatchObject({ description: null, dueDate: null });
      // A SQL NULL, not the JSON value null.
      const [row] = await app.get(PrismaService).$queryRaw<
        { cleared: boolean }[]
      >`SELECT "description_doc" IS NULL AS cleared FROM "Card" WHERE "id" = ${card.id}::uuid`;
      expect(row.cleared).toBe(true);
    });

    it('reorders a card within its list', async () => {
      await createCard(todoId, 'A');
      const b = await createCard(todoId, 'B');
      const c = await createCard(todoId, 'C');

      // Move C between A (1) and B (2).
      await ada
        .patch(`/cards/${c.id}`)
        .send({ position: (1 + b.position) / 2 })
        .expect(200);

      expect(await cardTitles(0)).toEqual(['A', 'C', 'B']);
    });

    it('moves a card to another list at the given position', async () => {
      const card = await createCard(todoId, 'To move');
      await createCard(doingId, 'Already there');

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({ listId: doingId, position: 0.5 })
        .expect(200);

      expect(res.body).toMatchObject({ listId: doingId, position: 0.5 });
      expect(await cardTitles(0)).toEqual([]);
      expect(await cardTitles(1)).toEqual(['To move', 'Already there']);
    });

    it('appends a card moved to another list without a position', async () => {
      const card = await createCard(todoId, 'To move');
      await createCard(doingId, 'One');
      await createCard(doingId, 'Two');

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({ listId: doingId })
        .expect(200);

      // Keeping its old position (1) would tie with "One" instead.
      expect(res.body.position).toBe(3);
      expect(await cardTitles(1)).toEqual(['One', 'Two', 'To move']);
    });

    it('archives and unarchives a card', async () => {
      const card = await createCard(todoId, 'Card');

      const archived = await ada
        .patch(`/cards/${card.id}`)
        .send({ archived: true })
        .expect(200);
      expect(archived.body.archived).toBe(true);

      const restored = await ada
        .patch(`/cards/${card.id}`)
        .send({ archived: false })
        .expect(200);
      expect(restored.body.archived).toBe(false);
    });

    describe('assignees', () => {
      let adaId: string;
      let graceId: string;
      let cardId: string;

      const assign = (assigneeIds: unknown, agent = ada) =>
        agent.patch(`/cards/${cardId}`).send({ assigneeIds });
      const assigned = async (id = board.id) =>
        (await getBoard(ada, id)).lists[0].cards[0].assigneeIds;

      beforeEach(async () => {
        adaId = (await ada.get('/auth/me').expect(200)).body.id;
        graceId = await shareBoard(app, board.id, 'grace@example.com');
        cardId = (await createCard(todoId, 'Card')).id;
      });

      it('an editor assigns people, the owner included, then changes and clears them', async () => {
        const both = [adaId, graceId].sort();
        const res = await assign([graceId, adaId], grace).expect(200);
        expect(res.body.assigneeIds).toEqual(both);
        expect(await assigned()).toEqual(both);

        // Another change leaves them alone.
        await ada.patch(`/cards/${cardId}`).send({ title: 'New' }).expect(200);
        expect(await assigned()).toEqual(both);

        await assign([graceId]).expect(200);
        expect(await assigned()).toEqual([graceId]);
        await assign([]).expect(200);
        expect(await assigned()).toEqual([]);
      });

      it('refuses someone who is not on the board, and changes nothing', async () => {
        await signUp(app, 'eve@example.com');
        const elsewhere = await createBoard(ada, 'Elsewhere');
        const eveId = await shareBoard(app, elsewhere.id, 'eve@example.com');
        await assign([graceId]).expect(200);

        for (const id of [eveId, UNKNOWN_ID])
          await ada
            .patch(`/cards/${cardId}`)
            .send({ title: 'New', assigneeIds: [adaId, id] })
            .expect(400);

        expect(await assigned()).toEqual([graceId]);
        expect(await cardTitles(0)).toEqual(['Card']);
      });

      it.each([
        ['null', () => null],
        ['an id that is not one', () => ['x']],
        ['the same person twice', () => [graceId, graceId]],
      ])('refuses %s', async (_label, ids) => {
        await assign(ids()).expect(400);
      });

      it('a card moved to another board keeps only the people who are on it', async () => {
        const other = await createBoard(ada, 'Other');
        await assign([adaId, graceId]).expect(200);

        const moved = await ada
          .patch(`/cards/${cardId}`)
          .send({ listId: other.lists[0].id })
          .expect(200);

        expect(moved.body.assigneeIds).toEqual([adaId]);
        expect(await assigned(other.id)).toEqual([adaId]);
      });
    });

    it("cannot move a card to another user's list", async () => {
      const card = await createCard(todoId, 'Card');
      const graceBoard = await createBoard(grace);

      await ada
        .patch(`/cards/${card.id}`)
        .send({ listId: graceBoard.lists[0].id })
        .expect(404);

      expect(await cardTitles(0)).toEqual(['Card']);
      expect(await cardTitles(0, grace, graceBoard.id)).toEqual([]);
    });

    it("returns 404 for another user's card and leaves it unchanged", async () => {
      const graceBoard = await createBoard(grace);
      const card = await createCard(graceBoard.lists[0].id, 'Secret', grace);

      await ada
        .patch(`/cards/${card.id}`)
        .send({ title: 'Hacked' })
        .expect(404);

      expect(await cardTitles(0, grace, graceBoard.id)).toEqual(['Secret']);
    });

    // Half an emoji, pasted from a program that cut it: saved all the same.
    it('replaces the characters of a description the database refuses', async () => {
      const card = await createCard(board.lists[0].id, 'Card');

      const res = await ada
        .patch(`/cards/${card.id}`)
        .send({
          description: doc({ type: 'text', text: 'a\ud83d b\u0000 🎄' }),
        })
        .expect(200);

      expect(res.body.description).toEqual(
        doc({ type: 'text', text: 'a\ufffd b\ufffd 🎄' }),
      );
    });

    it('accepts a description of many short lines', async () => {
      const card = await createCard(board.lists[0].id, 'Card');
      const line = {
        type: 'paragraph',
        content: [{ type: 'text', text: 'éé' }],
      };
      const description = {
        type: 'doc',
        content: Array.from({ length: 5000 }, () => line),
      };

      await ada.patch(`/cards/${card.id}`).send({ description }).expect(200);
    });

    it.each([
      ['an unknown priority', { priority: 'URGENT' }],
      ['a due date that is not a date', { dueDate: 'tomorrow' }],
      ['a due date written without dashes', { dueDate: '20261225' }],
      ['a due date given by its week', { dueDate: '2026-W10' }],
      ['a due date in year 0', { dueDate: '0000-01-01' }],
      ['a null title', { title: null }],
      ['a null archived flag', { archived: null }],
      ['a non-boolean archived flag', { archived: 'yes' }],
      [
        'a description over 10000 characters',
        { description: doc({ type: 'text', text: 'x'.repeat(10001) }) },
      ],
      ['a description in Markdown', { description: '## Context' }],
      ['an empty description', { description: { type: 'doc', content: [] } }],
      [
        'an image in the description',
        {
          description: {
            type: 'doc',
            content: [{ type: 'image', attrs: { src: 'https://x.fr/a.png' } }],
          },
        },
      ],
      [
        'a javascript: link in the description',
        {
          description: doc({
            type: 'text',
            text: 'click',
            marks: [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }],
          }),
        },
      ],
    ])('returns 400 for %s', async (_label, body) => {
      const card = await createCard(todoId, 'Card');
      await ada.patch(`/cards/${card.id}`).send(body).expect(400);
    });
  });

  describe('GET /cards/due', () => {
    /** Noon UTC, `days` from today, as the web app stores a due day. */
    const dueIn = (days: number) => {
      const day = new Date();
      day.setUTCDate(day.getUTCDate() + days);
      return `${day.toISOString().slice(0, 10)}T12:00:00.000Z`;
    };

    async function createDue(
      listId: string,
      title: string,
      days: number,
      changes: object = {},
    ) {
      const { id } = await createCard(listId, title);
      await ada
        .patch(`/cards/${id}`)
        .send({ dueDate: dueIn(days), ...changes })
        .expect(200);
      return id;
    }

    async function dueTitles(agent = ada) {
      const res = await agent.get('/cards/due').expect(200);
      return (res.body as { title: string }[]).map(({ title }) => title);
    }

    it('gathers the cards due on all my boards, the most urgent first', async () => {
      const other = await createBoard(ada, 'Other');
      await createDue(todoId, 'No priority', 1);
      await createDue(doingId, 'Low', 1, { priority: 'LOW' });
      await createDue(other.lists[0].id, 'High', 1, { priority: 'HIGH' });
      const late = await createDue(other.lists[1].id, 'Late', -3);

      const res = await ada.get('/cards/due').expect(200);

      expect(res.body[0]).toEqual({
        id: late,
        title: 'Late',
        priority: null,
        dueDate: dueIn(-3),
        list: {
          title: 'In progress',
          color: 'RED',
          board: { id: other.id, title: 'Other', color: 'RED' },
        },
      });
      expect(await dueTitles()).toEqual(['Late', 'High', 'Low', 'No priority']);
    });

    it('leaves out what is not to be done soon', async () => {
      await createCard(todoId, 'No date');
      await createDue(todoId, 'Archived', 0, { archived: true });
      await createDue(board.lists[2].id, 'Done', 0);
      await createDue(todoId, 'Far', 30);
      await createDue(todoId, 'In a week', 7);

      expect(await dueTitles()).toEqual(['In a week']);
    });

    it('on a shared board, shows my cards and those of nobody', async () => {
      const graceId = await shareBoard(app, board.id, 'grace@example.com');
      const { id: adaId } = (await ada.get('/auth/me').expect(200)).body;
      await createDue(todoId, 'Nobody', 0);
      await createDue(todoId, 'Ada', 1, { assigneeIds: [adaId] });
      await createDue(todoId, 'Grace', 2, { assigneeIds: [graceId] });
      await createDue(todoId, 'Both', 3, { assigneeIds: [adaId, graceId] });

      expect(await dueTitles(ada)).toEqual(['Nobody', 'Ada', 'Both']);
      expect(await dueTitles(grace)).toEqual(['Nobody', 'Grace', 'Both']);
    });

    it('shows a stranger nothing', async () => {
      await createDue(todoId, 'Secret', 0);

      expect(await dueTitles(grace)).toEqual([]);
      await request(app.getHttpServer()).get('/cards/due').expect(401);
    });
  });

  describe('GET /cards/mine', () => {
    async function createTask(listId: string, title: string, changes: object) {
      const { id } = await createCard(listId, title);
      await ada.patch(`/cards/${id}`).send(changes).expect(200);
      return id;
    }

    async function taskTitles(agent = ada) {
      const res = await agent.get('/cards/mine').expect(200);
      return (res.body as { title: string }[]).map(({ title }) => title);
    }

    it('gathers every card of the boards I am alone on, dated ones first', async () => {
      const other = await createBoard(ada, 'Other');
      const soon = '2026-12-25T12:00:00.000Z';
      await createCard(todoId, 'No date');
      await createTask(doingId, 'No date, high', { priority: 'HIGH' });
      await createTask(todoId, 'Far', { dueDate: '2099-01-01T12:00:00.000Z' });
      await createTask(todoId, 'Soon', { dueDate: soon });
      const first = await createTask(other.lists[1].id, 'Soon, high', {
        dueDate: soon,
        priority: 'HIGH',
      });

      const res = await ada.get('/cards/mine').expect(200);

      expect(res.body[0]).toEqual({
        id: first,
        title: 'Soon, high',
        priority: 'HIGH',
        dueDate: soon,
        list: {
          title: 'In progress',
          color: 'RED',
          board: { id: other.id, title: 'Other', color: 'RED' },
        },
      });
      expect(await taskTitles()).toEqual([
        'Soon, high',
        'Soon',
        'Far',
        'No date, high',
        'No date',
      ]);
    });

    it('leaves out the archived cards and the finished ones', async () => {
      await createTask(todoId, 'Archived', { archived: true });
      await createCard(board.lists[2].id, 'Done');
      await createCard(todoId, 'To do');

      expect(await taskTitles()).toEqual(['To do']);
    });

    it('on a shared board, shows only the cards assigned to me', async () => {
      const graceId = await shareBoard(app, board.id, 'grace@example.com');
      const { id: adaId } = (await ada.get('/auth/me').expect(200)).body;
      const task = (title: string, day: number, assigneeIds: string[]) =>
        createTask(todoId, title, {
          dueDate: `2026-12-0${day}T12:00:00.000Z`,
          assigneeIds,
        });
      await task('Nobody', 1, []);
      await task('Ada', 2, [adaId]);
      await task('Grace', 3, [graceId]);
      await task('Both', 4, [adaId, graceId]);

      expect(await taskTitles(ada)).toEqual(['Ada', 'Both']);
      expect(await taskTitles(grace)).toEqual(['Grace', 'Both']);
    });

    it('shows a stranger nothing', async () => {
      await createCard(todoId, 'Secret');

      expect(await taskTitles(grace)).toEqual([]);
      await request(app.getHttpServer()).get('/cards/mine').expect(401);
    });
  });

  describe('DELETE /cards/:id', () => {
    it('deletes the card', async () => {
      const card = await createCard(todoId, 'Card');

      await ada.delete(`/cards/${card.id}`).expect(204);

      expect(await cardTitles(0)).toEqual([]);
    });

    it("returns 404 for another user's card and keeps it", async () => {
      const graceBoard = await createBoard(grace);
      const card = await createCard(graceBoard.lists[0].id, 'Secret', grace);

      await ada.delete(`/cards/${card.id}`).expect(404);

      expect(await cardTitles(0, grace, graceBoard.id)).toEqual(['Secret']);
    });
  });
});
