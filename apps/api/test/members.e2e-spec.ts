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
  shareBoard,
} from './support/fixtures.js';

/** Ada owns the board, Grace then Linus edit it, Eve is a stranger. */
describe('Board members (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let grace: TestAgent;
  let linus: TestAgent;
  let eve: TestAgent;
  let board: BoardDetailBody;
  let id: { ada: string; grace: string; linus: string; eve: string };

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    linus = await signUp(app, 'linus@example.com');
    eve = await signUp(app, 'eve@example.com');
    board = await createBoard(ada, 'Shared');
    const userId = async (agent: TestAgent) =>
      (await agent.get('/auth/me').expect(200)).body.id as string;
    // Dated: added in the same millisecond, their order would be random.
    const share = (email: string, joinedAt: string) =>
      shareBoard(app, board.id, email, new Date(joinedAt));
    id = {
      ada: await userId(ada),
      grace: await share('grace@example.com', '2026-12-01'),
      linus: await share('linus@example.com', '2026-12-02'),
      eve: await userId(eve),
    };
  });

  afterAll(async () => {
    await app.close();
  });

  const path = (userId = '') =>
    `/boards/${board.id}/members${userId && `/${userId}`}`;
  const memberIds = async () =>
    ((await ada.get(path()).expect(200)).body as { id: string }[]).map(
      (member) => member.id,
    );

  it('requires authentication', async () => {
    const anyone = request(app.getHttpServer());
    await anyone.get(path()).expect(401);
    await anyone.delete(path(id.grace)).expect(401);
  });

  it('shows the owner first, then the editors as they joined', async () => {
    const name = { firstName: 'Ada', lastName: 'Lovelace' };
    const members = [
      { id: id.ada, ...name, email: 'ada@example.com', role: 'OWNER' },
      { id: id.grace, ...name, email: 'grace@example.com', role: 'EDITOR' },
      { id: id.linus, ...name, email: 'linus@example.com', role: 'EDITOR' },
    ];

    expect((await ada.get(path()).expect(200)).body).toEqual(members);
    expect((await grace.get(path()).expect(200)).body).toEqual(members);
    // With the board too, for the avatars above it.
    expect(await getBoard(grace, board.id)).toMatchObject({ members });
  });

  it('the owner removes an editor, who loses the board', async () => {
    const listId = board.lists[0].id;
    const card = await grace
      .post('/cards')
      .send({ listId, title: 'By Grace' })
      .expect(201);
    const item = await grace
      .post(`/cards/${card.body.id}/checklist`)
      .send({ text: 'Item' })
      .expect(201);
    await grace
      .patch(`/cards/${card.body.id}`)
      .send({ dueDate: new Date().toISOString() })
      .expect(200);
    expect((await grace.get('/cards/due').expect(200)).body).toHaveLength(1);

    await ada.delete(path(id.grace)).expect(204);

    expect((await grace.get('/boards').expect(200)).body).toEqual([]);
    expect((await grace.get('/cards/due').expect(200)).body).toEqual([]);
    await grace.get(`/boards/${board.id}`).expect(404);
    await grace.get(path()).expect(404);
    await grace
      .post('/lists')
      .send({ boardId: board.id, title: 'x' })
      .expect(404);
    await grace
      .patch(`/cards/${card.body.id}`)
      .send({ title: 'x' })
      .expect(404);
    await grace
      .patch(`/checklist/${item.body.id}`)
      .send({ text: 'x' })
      .expect(404);

    const { lists } = await getBoard(linus, board.id);
    expect(lists).toHaveLength(3);
    expect(lists[0].cards).toMatchObject([
      { title: 'By Grace', checklist: [{ text: 'Item' }] },
    ]);
  });

  it('someone removed is no longer assigned to its cards, only to those elsewhere', async () => {
    const other = await createBoard(ada, 'Other');
    await shareBoard(app, other.id, 'grace@example.com');
    for (const { lists } of [board, other]) {
      const card = await ada
        .post('/cards')
        .send({ listId: lists[0].id, title: 'Card' })
        .expect(201);
      await ada
        .patch(`/cards/${card.body.id}`)
        .send({ assigneeIds: [id.ada, id.grace], archived: true })
        .expect(200);
    }

    await ada.delete(path(id.grace)).expect(204);

    const assigned = async (boardId: string) =>
      (await getBoard(ada, boardId)).lists[0].cards[0].assigneeIds;
    expect(await assigned(board.id)).toEqual([id.ada]);
    expect(await assigned(other.id)).toEqual([id.ada, id.grace].sort());
  });

  it('someone removed loses their tasks; alone again, the owner gets them all', async () => {
    const listId = board.lists[0].id;
    const card = await ada
      .post('/cards')
      .send({ listId, title: 'For Grace' })
      .expect(201);
    await ada
      .patch(`/cards/${card.body.id}`)
      .send({ assigneeIds: [id.grace] })
      .expect(200);
    const tasks = async (agent: TestAgent) =>
      (await agent.get('/cards/mine').expect(200)).body as object[];
    expect(await tasks(grace)).toHaveLength(1);

    await ada.delete(path(id.grace)).expect(204);
    expect(await tasks(grace)).toEqual([]);
    expect(await tasks(ada)).toEqual([]);

    await ada.delete(path(id.linus)).expect(204);
    expect(await tasks(ada)).toHaveLength(1);
  });

  it('an editor leaves; leaving again answers 404', async () => {
    await grace.delete(path(id.grace)).expect(204);
    await grace.delete(path(id.grace)).expect(404);

    expect(await memberIds()).toEqual([id.ada, id.linus]);
  });

  it('an editor cannot remove anyone else', async () => {
    await grace.delete(path(id.linus)).expect(403);
    await grace.delete(path(id.ada)).expect(403);

    expect(await memberIds()).toEqual([id.ada, id.grace, id.linus]);
  });

  it('the owner cannot leave', async () => {
    await ada.delete(path(id.ada)).expect(403);

    expect(await memberIds()).toEqual([id.ada, id.grace, id.linus]);
  });

  it('someone who is not a member gets 404', async () => {
    await eve.get(path()).expect(404);
    await eve.delete(path(id.grace)).expect(404);
    await eve.delete(path(id.eve)).expect(404);

    expect(await memberIds()).toEqual([id.ada, id.grace, id.linus]);
  });

  it('removing someone who is not a member answers 404', async () => {
    await ada.delete(path(id.eve)).expect(404);

    expect(await memberIds()).toEqual([id.ada, id.grace, id.linus]);
  });
});
