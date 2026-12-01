import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard, getBoard, UNKNOWN_ID } from './support/fixtures.js';

describe('Checklist (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let grace: TestAgent;
  let boardId: string;
  let cardId: string;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    ({ boardId, cardId } = await createCard(ada));
  });

  afterAll(async () => {
    await app.close();
  });

  async function createCard(agent: TestAgent) {
    const board = await createBoard(agent);
    const card = await agent
      .post('/cards')
      .send({ listId: board.lists[0].id, title: 'Carte' })
      .expect(201);
    return { boardId: board.id, cardId: card.body.id as string };
  }

  async function addItem(text: string, agent = ada, card = cardId) {
    const res = await agent
      .post(`/cards/${card}/checklist`)
      .send({ text })
      .expect(201);
    return res.body as { id: string; position: number };
  }

  async function checklist(agent = ada, board = boardId) {
    const detail = await getBoard(agent, board);
    return detail.lists[0].cards[0].checklist;
  }

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .post(`/cards/${cardId}/checklist`)
      .send({ text: 'x' })
      .expect(401);
  });

  describe('POST /cards/:id/checklist', () => {
    it('adds an unchecked item at the end of the checklist', async () => {
      await addItem('Premier');

      const res = await ada
        .post(`/cards/${cardId}/checklist`)
        .send({ text: 'Second' })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        cardId,
        text: 'Second',
        done: false,
        position: 2,
      });
      expect((await checklist()).map((i) => i.text)).toEqual([
        'Premier',
        'Second',
      ]);
    });

    it("returns 404 for another user's card", async () => {
      const graceCard = await createCard(grace);

      await ada
        .post(`/cards/${graceCard.cardId}/checklist`)
        .send({ text: 'Intrus' })
        .expect(404);

      expect(await checklist(grace, graceCard.boardId)).toEqual([]);
    });

    it('returns 404 for an unknown card', async () => {
      await ada
        .post(`/cards/${UNKNOWN_ID}/checklist`)
        .send({ text: 'x' })
        .expect(404);
    });

    it.each([
      ['a missing text', {}],
      ['an empty text', { text: ' ' }],
      ['a text over 500 characters', { text: 'x'.repeat(501) }],
      ['a done flag (set it with PATCH)', { text: 'x', done: true }],
    ])('returns 400 for %s', async (_label, body) => {
      await ada.post(`/cards/${cardId}/checklist`).send(body).expect(400);
    });
  });

  describe('PATCH /checklist/:id', () => {
    it('checks and unchecks an item', async () => {
      const item = await addItem('Tâche');

      const checked = await ada
        .patch(`/checklist/${item.id}`)
        .send({ done: true })
        .expect(200);
      expect(checked.body.done).toBe(true);

      const unchecked = await ada
        .patch(`/checklist/${item.id}`)
        .send({ done: false })
        .expect(200);
      expect(unchecked.body.done).toBe(false);
    });

    it('edits the text', async () => {
      const item = await addItem('Brouillon');

      const res = await ada
        .patch(`/checklist/${item.id}`)
        .send({ text: 'Version finale' })
        .expect(200);

      expect(res.body.text).toBe('Version finale');
    });

    it('reorders an item', async () => {
      await addItem('A');
      await addItem('B');
      const c = await addItem('C');

      await ada.patch(`/checklist/${c.id}`).send({ position: 0.5 }).expect(200);

      expect((await checklist()).map((i) => i.text)).toEqual(['C', 'A', 'B']);
    });

    it("returns 404 for another user's item and leaves it unchanged", async () => {
      const graceCard = await createCard(grace);
      const item = await addItem('Secret', grace, graceCard.cardId);

      await ada.patch(`/checklist/${item.id}`).send({ done: true }).expect(404);

      expect(await checklist(grace, graceCard.boardId)).toMatchObject([
        { text: 'Secret', done: false },
      ]);
    });

    it.each([
      ['a null done flag', { done: null }],
      ['a null text', { text: null }],
      ['a cardId (items cannot change card)', { cardId: UNKNOWN_ID }],
    ])('returns 400 for %s', async (_label, body) => {
      const item = await addItem('Tâche');
      await ada.patch(`/checklist/${item.id}`).send(body).expect(400);
    });
  });

  describe('DELETE /checklist/:id', () => {
    it('deletes the item', async () => {
      const item = await addItem('Tâche');

      await ada.delete(`/checklist/${item.id}`).expect(204);

      expect(await checklist()).toEqual([]);
    });

    it("returns 404 for another user's item and keeps it", async () => {
      const graceCard = await createCard(grace);
      const item = await addItem('Secret', grace, graceCard.cardId);

      await ada.delete(`/checklist/${item.id}`).expect(404);

      expect(await checklist(grace, graceCard.boardId)).toHaveLength(1);
    });
  });
});
