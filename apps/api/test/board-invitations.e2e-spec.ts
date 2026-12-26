import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { MailTimeout } from '../src/mail/mailer.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, TestMailer } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard, shareBoard, UNKNOWN_ID } from './support/fixtures.js';

const LINUS = 'linus@example.com';
const DAY_MS = 24 * 60 * 60 * 1000;

/** Ada owns the board, Grace edits it, Eve is a stranger. */
describe('Invitations of a board (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let mailer: TestMailer;
  let ada: TestAgent;
  let grace: TestAgent;
  let eve: TestAgent;
  let boardId: string;

  // A fresh app per test: the counts of emails live in its memory.
  beforeEach(async () => {
    mailer = new TestMailer();
    app = await createTestApp(mailer);
    prisma = app.get(PrismaService);
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    eve = await signUp(app, 'eve@example.com');
    await prisma.user.update({
      where: { email: 'ada@example.com' },
      data: { emailVerifiedAt: new Date() },
    });
    boardId = (await createBoard(ada, 'Secret plans')).id;
    await shareBoard(app, boardId, 'grace@example.com');
    // The welcome emails leave after the answer: out of the way.
    await vi.waitFor(() => expect(mailer.sent).toHaveLength(3));
    mailer.sent.length = 0;
  });

  afterEach(async () => {
    await app.close();
  });

  const path = (rest = '') => `/boards/${boardId}/invitations${rest}`;
  const invite = (email: string, agent = ada) =>
    agent.post(path()).send({ email });
  const invited = async (email = LINUS) =>
    (await invite(email).expect(201)).body as { id: string; expiresAt: string };
  const resend = (id: string) => ada.post(path(`/${id}/resend`));
  const cancel = (id: string) => ada.delete(path(`/${id}`));
  const list = async () =>
    (await ada.get(path()).expect(200)).body as { id: string; email: string }[];
  const emails = async () => (await list()).map(({ email }) => email);
  /** Invitations in the database, without sending anything. */
  const fill = (count: number) =>
    prisma.boardInvitation.createMany({
      data: Array.from({ length: count }, (_, i) => ({
        boardId,
        email: `guest${i}@example.com`,
        tokenHash: `hash${i}`,
        expiresAt: new Date(Date.now() + DAY_MS),
      })),
    });

  it('sends a link, and lists the invitation as waiting', async () => {
    const res = await invite('  Linus@Example.com ').expect(201);

    expect(res.body).toEqual({
      id: expect.any(String),
      email: LINUS,
      createdAt: expect.any(String),
      expiresAt: expect.any(String),
    });
    const days = (Date.parse(res.body.expiresAt) - Date.now()) / DAY_MS;
    expect(days).toBeCloseTo(7, 2);
    expect(await list()).toEqual([res.body]);

    expect(mailer.sent).toHaveLength(1);
    const { to, subject, text, html } = mailer.sent[0];
    expect(to).toBe(LINUS);
    expect(subject).toBe('You’re invited to a Kanbase board');
    expect(text).toMatch(/http:\/\/localhost:3001\/invitation#token=[\w-]{43}/);
    expect(text).toContain('ada@example.com');
    // Free texts: an invitation must not carry any message.
    expect(subject + text + html).not.toMatch(/Lovelace|Secret plans/);
  });

  // Both are valid addresses.
  it.each(['"win a prize"@evil.com', 'win\u2003a\u2003prize@evil.com'])(
    'does not quote an address that reads like a text: %s',
    async (email) => {
      await prisma.user.update({
        where: { email: 'ada@example.com' },
        data: { email },
      });

      await invited();

      const { subject, text, html } = mailer.sent[0];
      expect(subject + text + html).not.toMatch(/win|prize|evil/);
      expect(text).toContain('Someone invites you');
    },
  );

  it('answers the same whether the address has an account or not', async () => {
    const known = await invite('eve@example.com').expect(201);
    const unknown = await invite('nobody@example.com').expect(201);

    expect(Object.keys(known.body)).toEqual(Object.keys(unknown.body));
    expect(mailer.sent.map(({ to }) => to)).toEqual([
      'eve@example.com',
      'nobody@example.com',
    ]);
  });

  it.each([
    ['the owner', 'ada@example.com', 'ALREADY_MEMBER'],
    ['an editor', 'grace@example.com', 'ALREADY_MEMBER'],
    ['someone invited, even long ago', LINUS, 'ALREADY_INVITED'],
  ])('refuses to invite %s', async (_, email, code) => {
    await prisma.boardInvitation.create({
      data: { boardId, email: LINUS, tokenHash: 'x', expiresAt: new Date(0) },
    });

    const res = await invite(email).expect(409);

    expect(res.body.code).toBe(code);
    expect(mailer.sent).toEqual([]);
    expect(await emails()).toEqual([LINUS]);
  });

  it('refuses until the owner has confirmed their address', async () => {
    await prisma.user.updateMany({ data: { emailVerifiedAt: null } });

    const res = await invite(LINUS).expect(403);

    expect(res.body.code).toBe('EMAIL_NOT_CONFIRMED');
    expect(mailer.sent).toEqual([]);
  });

  it('holds 20 people, invitations included', async () => {
    await fill(18);

    const res = await invite(LINUS).expect(409);
    expect(res.body.code).toBe('BOARD_FULL');

    await cancel((await list())[0].id).expect(204);
    await invite(LINUS).expect(201);
  });

  it.each([
    ['to one address', 0, [LINUS, LINUS]],
    ['for the last place', 17, [LINUS, 'other@example.com']],
  ])(
    'lets one of two invitations at once through, %s',
    async (_, taken, to) => {
      await fill(taken);

      const answers = await Promise.all(to.map((email) => invite(email)));

      const statuses = answers.map(({ status }) => status);
      expect(statuses.sort((a, b) => a - b)).toEqual([201, 409]);
      expect(mailer.sent).toHaveLength(1);
      expect(await list()).toHaveLength(taken + 1);
    },
  );

  it('keeps nothing when the email could not leave', async () => {
    vi.spyOn(mailer, 'send').mockRejectedValueOnce(new Error('refused'));

    await invite(LINUS).expect(503);

    expect(await list()).toEqual([]);
    await invite(LINUS).expect(201);
  });

  it('keeps an invitation whose email may have left', async () => {
    vi.spyOn(mailer, 'send').mockRejectedValueOnce(new MailTimeout());

    await invite(LINUS).expect(201);

    expect(await emails()).toEqual([LINUS]);
  });

  // Several boards shared with one person on the same day.
  it('sends at most 10 emails a day to one address, all boards together', async () => {
    for (let i = 0; i < 8; i++) {
      const other = await createBoard(ada, `Board ${i}`);
      await ada
        .post(`/boards/${other.id}/invitations`)
        .send({ email: LINUS })
        .expect(201);
    }
    const { id } = await invited();
    await resend(id).expect(200);

    await resend(id).expect(429);
    await cancel(id).expect(204);
    const res = await invite(LINUS).expect(429);

    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    expect(mailer.sent).toHaveLength(10);
    await invite('other@example.com').expect(201);
  });

  it('sends at most 20 emails a day, not counting what was refused', async () => {
    for (let i = 0; i < 20; i++) {
      await invite('grace@example.com').expect(409);
      await cancel((await invited(`guest${i}@example.com`)).id).expect(204);
    }

    await invite(LINUS).expect(429);

    expect(mailer.sent).toHaveLength(20);
  });

  it('cancels an invitation, of this board only', async () => {
    const { id } = await invited();
    const other = await createBoard(ada, 'Other');

    await ada.delete(`/boards/${other.id}/invitations/${id}`).expect(404);
    expect(await emails()).toEqual([LINUS]);

    await cancel(id).expect(204);
    await cancel(id).expect(404);
    expect(await list()).toEqual([]);
  });

  it('resends with a new link and 7 more days', async () => {
    const first = await invited();
    const old = new Date(Date.now() - DAY_MS);
    await prisma.boardInvitation.updateMany({ data: { expiresAt: old } });
    const before = await prisma.boardInvitation.findFirstOrThrow();

    const res = await resend(first.id).expect(200);

    const days = (Date.parse(res.body.expiresAt) - Date.now()) / DAY_MS;
    expect(days).toBeCloseTo(7, 2);
    expect(res.body).toEqual({ ...first, expiresAt: res.body.expiresAt });
    expect(await list()).toEqual([res.body]);
    expect(mailer.sent.map(({ to }) => to)).toEqual([LINUS, LINUS]);
    const after = await prisma.boardInvitation.findFirstOrThrow();
    expect(after.tokenHash).not.toBe(before.tokenHash);
  });

  it('keeps the previous link when the new one could not leave', async () => {
    const { id } = await invited();
    const before = await prisma.boardInvitation.findFirstOrThrow();
    vi.spyOn(mailer, 'send').mockRejectedValueOnce(new Error('refused'));

    await resend(id).expect(503);

    expect(await prisma.boardInvitation.findFirstOrThrow()).toEqual(before);
  });

  it('keeps the link received when two new ones could not leave', async () => {
    const { id } = await invited();
    const before = await prisma.boardInvitation.findFirstOrThrow();
    const failures: (() => void)[] = [];
    const send = vi
      .spyOn(mailer, 'send')
      .mockImplementation(
        () =>
          new Promise((_, reject) =>
            failures.push(() => reject(new Error('refused'))),
          ),
      );
    const answers: Promise<number>[] = [];
    for (const nth of [1, 2]) {
      answers.push(resend(id).then(({ status }) => status));
      await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(nth));
    }

    for (const [i, fail] of failures.entries()) {
      fail();
      expect(await answers[i]).toBe(503);
    }

    expect(await prisma.boardInvitation.findFirstOrThrow()).toEqual(before);
  });

  it('keeps the link an editor joined with when inviting again fails', async () => {
    await invited('eve@example.com');
    const joinedId = await shareBoard(app, boardId, 'eve@example.com');
    await prisma.boardInvitation.updateMany({ data: { joinedId } });
    await prisma.user.update({
      where: { id: joinedId },
      data: { email: 'eve@new.example.com' },
    });
    const before = await prisma.boardInvitation.findFirstOrThrow();
    vi.spyOn(mailer, 'send').mockRejectedValueOnce(new Error('refused'));

    await invite('eve@example.com').expect(503);

    expect(await prisma.boardInvitation.findFirstOrThrow()).toEqual(before);
  });

  it('does not resend what was canceled, accepted, or is on another board', async () => {
    const { id: canceled } = await invited();
    await cancel(canceled).expect(204);
    const { id: accepted } = await invited('eve@example.com');
    const joinedId = await shareBoard(app, boardId, 'eve@example.com');
    await prisma.boardInvitation.update({
      where: { id: accepted },
      data: { joinedId },
    });
    const { id: elsewhere } = await invited('other@example.com');
    const other = await createBoard(ada, 'Other');
    mailer.sent.length = 0;

    await resend(canceled).expect(404);
    await resend(accepted).expect(404);
    await ada
      .post(`/boards/${other.id}/invitations/${elsewhere}/resend`)
      .expect(404);

    expect(mailer.sent).toEqual([]);
  });

  it('only the owner sees, sends and cancels invitations', async () => {
    const { id } = await invited();
    const requests = (agent: TestAgent) => [
      agent.get(path()),
      invite('other@example.com', agent),
      agent.post(path(`/${id}/resend`)),
      agent.delete(path(`/${id}`)),
    ];

    for (const req of requests(grace)) await req.expect(403);
    for (const req of requests(eve)) await req.expect(404);
    for (const req of requests(request.agent(app.getHttpServer())))
      await req.expect(401);

    expect(await emails()).toEqual([LINUS]);
    expect(mailer.sent).toHaveLength(1);
    await ada.delete(path(`/${UNKNOWN_ID}`)).expect(404);
  });
});
