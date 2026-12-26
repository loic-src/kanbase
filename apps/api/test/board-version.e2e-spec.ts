import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, TestMailer } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import {
  BoardDetailBody,
  createBoard,
  getBoard,
  shareBoard,
} from './support/fixtures.js';

const LINUS = 'linus@example.com';

/** Ada owns the board, Grace edits it, Linus is invited, Eve is a stranger. */
describe('Board version (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let mailer: TestMailer;
  let ada: TestAgent;
  let grace: TestAgent;
  let linus: TestAgent;
  let eve: TestAgent;
  let board: BoardDetailBody;
  let id: {
    list: string;
    empty: string;
    card: string;
    item: string;
    grace: string;
    invitation: string;
  };

  // A fresh app per test: the counts of emails live in its memory.
  beforeEach(async () => {
    mailer = new TestMailer();
    app = await createTestApp(mailer);
    prisma = app.get(PrismaService);
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    linus = await signUp(app, LINUS);
    eve = await signUp(app, 'eve@example.com');
    await prisma.user.updateMany({ data: { emailVerifiedAt: new Date() } });
    // The welcome emails leave after the answer: out of the way.
    await vi.waitFor(() => expect(mailer.sent).toHaveLength(4));
    board = await createBoard(ada);
    const [list, empty] = board.lists;
    const add = async (path: string, body: object) =>
      (await ada.post(path).send(body).expect(201)).body.id as string;
    const card = await add('/cards', { listId: list.id, title: 'Card' });
    id = {
      list: list.id,
      empty: empty.id,
      card,
      item: await add(`/cards/${card}/checklist`, { text: 'Item' }),
      grace: await shareBoard(app, board.id, 'grace@example.com'),
      invitation: await add(`/boards/${board.id}/invitations`, {
        email: LINUS,
      }),
    };
  });

  afterEach(async () => {
    await app.close();
  });

  const versionOf = async (boardId = board.id) =>
    (await ada.get(`/boards/${boardId}/version`).expect(200)).body
      .version as number;
  const token = () =>
    /\/invitation#token=([\w-]+)/.exec(mailer.sent.at(-1)!.text)![1];

  it.each<[string, () => ReturnType<TestAgent['get']>]>([
    [
      'changing the board',
      () => grace.patch(`/boards/${board.id}`).send({ title: 'New' }),
    ],
    [
      'adding a list',
      () => grace.post('/lists').send({ boardId: board.id, title: 'New' }),
    ],
    [
      'renaming a list',
      () => grace.patch(`/lists/${id.list}`).send({ title: 'New' }),
    ],
    [
      'moving a list',
      () => grace.patch(`/lists/${id.list}`).send({ position: 9 }),
    ],
    ['deleting a list', () => grace.delete(`/lists/${id.list}`)],
    [
      'adding a card',
      () => grace.post('/cards').send({ listId: id.list, title: 'New' }),
    ],
    [
      'changing a card',
      () => grace.patch(`/cards/${id.card}`).send({ title: 'New' }),
    ],
    [
      'moving a card',
      () => grace.patch(`/cards/${id.card}`).send({ listId: id.empty }),
    ],
    ['deleting a card', () => grace.delete(`/cards/${id.card}`)],
    [
      'adding a checklist item',
      () => grace.post(`/cards/${id.card}/checklist`).send({ text: 'New' }),
    ],
    [
      'checking a checklist item',
      () => grace.patch(`/checklist/${id.item}`).send({ done: true }),
    ],
    [
      'moving a checklist item',
      () => grace.patch(`/checklist/${id.item}`).send({ position: 9 }),
    ],
    ['deleting a checklist item', () => grace.delete(`/checklist/${id.item}`)],
    [
      'inviting',
      () =>
        ada
          .post(`/boards/${board.id}/invitations`)
          .send({ email: 'other@example.com' }),
    ],
    [
      'resending an invitation',
      () => ada.post(`/boards/${board.id}/invitations/${id.invitation}/resend`),
    ],
    [
      'canceling an invitation',
      () => ada.delete(`/boards/${board.id}/invitations/${id.invitation}`),
    ],
    ['joining', () => linus.post(`/invitations/${id.invitation}/accept`)],
    ['declining', () => linus.post(`/invitations/${id.invitation}/decline`)],
    [
      'declining by the link',
      () => linus.post('/invitations/link/decline').send({ token: token() }),
    ],
    [
      'removing a member',
      () => ada.delete(`/boards/${board.id}/members/${id.grace}`),
    ],
    ['leaving', () => grace.delete(`/boards/${board.id}/members/${id.grace}`)],
  ])('%s raises the version', async (_, change) => {
    const before = await versionOf();

    expect((await change()).status).toBeLessThan(300);

    expect(await versionOf()).toBeGreaterThan(before);
  });

  it('a card sent to another board raises both versions', async () => {
    const other = await createBoard(ada, 'Other');
    const before = [await versionOf(), await versionOf(other.id)];

    await ada
      .patch(`/cards/${id.card}`)
      .send({ listId: other.lists[0].id })
      .expect(200);

    expect(await versionOf()).toBeGreaterThan(before[0]);
    expect(await versionOf(other.id)).toBeGreaterThan(before[1]);
  });

  it('what is refused raises nothing', async () => {
    const before = await versionOf();

    await eve.patch(`/cards/${id.card}`).send({ title: 'x' }).expect(404);
    await ada.delete(`/lists/${id.list}?onlyIfEmpty=true`).expect(409);

    expect(await versionOf()).toBe(before);
  });

  it('reading the board gives the version it shows', async () => {
    const shown = (await ada.get(`/boards/${board.id}`).expect(200)).body
      .version as number;

    expect(shown).toBeGreaterThan(0);
    expect(await versionOf()).toBe(shown);
  });

  it('only members read the version', async () => {
    const path = `/boards/${board.id}/version`;
    await grace.get(path).expect(200);
    await eve.get(path).expect(404);
    await request(app.getHttpServer()).get(path).expect(401);

    await ada.delete(`/boards/${board.id}/members/${id.grace}`).expect(204);
    await grace.get(path).expect(404);
  });

  it('says when others are on the board, or may be soon', async () => {
    const other = await createBoard(ada, 'Other');
    const live = async () =>
      (await getBoard(ada, other.id)) as unknown as { live: boolean };
    expect(await live()).toMatchObject({ live: false });

    await ada
      .post(`/boards/${other.id}/invitations`)
      .send({ email: LINUS })
      .expect(201);
    // Nobody has joined yet.
    expect(await live()).toMatchObject({
      live: true,
      members: [{ role: 'OWNER' }],
    });

    await prisma.boardInvitation.updateMany({
      data: { expiresAt: new Date(0) },
    });
    expect(await live()).toMatchObject({ live: false });

    const editor = await shareBoard(app, other.id, LINUS);
    expect(await live()).toMatchObject({ live: true });

    await ada.delete(`/boards/${other.id}/members/${editor}`).expect(204);
    expect(await live()).toMatchObject({ live: false });
  });
});
