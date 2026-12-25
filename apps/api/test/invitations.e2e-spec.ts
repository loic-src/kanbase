import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, TestMailer } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import { createBoard } from './support/fixtures.js';

const ADA = 'ada@example.com';
const LINUS = 'linus@example.com';
const EVE = 'eve@example.com';

/** Ada invites Linus to her board; Eve is someone else. */
describe('Answering an invitation (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let mailer: TestMailer;
  let ada: TestAgent;
  let linus: TestAgent;
  let eve: TestAgent;
  let boardId: string;
  let invitationId: string;
  let token: string;

  // A fresh app per test: the counts of emails live in its memory.
  beforeEach(async () => {
    mailer = new TestMailer();
    app = await createTestApp(mailer);
    prisma = app.get(PrismaService);
    await resetDb(app);
    ada = await signUp(app, ADA);
    linus = await signUp(app, LINUS);
    eve = await signUp(app, EVE);
    await confirmAddress(ADA);
    boardId = (await createBoard(ada, 'Launch')).id;
    // The welcome emails leave after the answer: out of the way.
    await vi.waitFor(() => expect(mailer.sent).toHaveLength(3));
    ({ invitationId, token } = await invite());
  });

  afterEach(async () => {
    await app.close();
  });

  const confirmAddress = (email: string) =>
    prisma.user.update({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    });
  const lastToken = () =>
    /\/invitation#token=([\w-]+)/.exec(mailer.sent.at(-1)!.text)![1];
  const invite = async () => {
    const res = await ada
      .post(`/boards/${boardId}/invitations`)
      .send({ email: LINUS })
      .expect(201);
    return { invitationId: res.body.id as string, token: lastToken() };
  };
  const signedOut = () => request.agent(app.getHttpServer());

  const readLink = (link = token, agent = signedOut()) =>
    agent.post('/invitations/link').send({ token: link });
  const acceptLink = (agent: TestAgent, link = token) =>
    agent.post('/invitations/link/accept').send({ token: link });
  const declineLink = (link = token) =>
    signedOut().post('/invitations/link/decline').send({ token: link });
  const received = async (agent: TestAgent) =>
    (await agent.get('/invitations').expect(200)).body as unknown[];
  const members = async () =>
    (
      (await ada.get(`/boards/${boardId}/members`).expect(200)).body as {
        email: string;
        role: string;
      }[]
    ).map(({ email, role }) => `${email} ${role}`);
  const waiting = async () =>
    (await ada.get(`/boards/${boardId}/invitations`).expect(200))
      .body as unknown[];
  const verified = async (agent: TestAgent) =>
    (await agent.get('/auth/me').expect(200)).body.emailVerified as boolean;

  it('the link shows the board and who invites, signed out', async () => {
    const res = await readLink().expect(200);

    expect(res.body).toEqual({
      email: LINUS,
      boardTitle: 'Launch',
      invitedBy: ADA,
      joined: false,
    });
  });

  it('joins by the link, which confirms the address', async () => {
    expect(await verified(linus)).toBe(false);

    const res = await acceptLink(linus).expect(200);

    expect(res.body).toEqual({ boardId });
    const board = await linus.get(`/boards/${boardId}`).expect(200);
    expect(board.body.role).toBe('EDITOR');
    expect(await verified(linus)).toBe(true);
    expect(await waiting()).toEqual([]);
    expect(await members()).toEqual([`${ADA} OWNER`, `${LINUS} EDITOR`]);
  });

  it('joining twice, even at once, leads to the board', async () => {
    const answers = await Promise.all([acceptLink(linus), acceptLink(linus)]);

    for (const { status, body } of answers)
      expect({ status, body }).toEqual({ status: 200, body: { boardId } });
    // Expired since: they are on the board all the same.
    await prisma.boardInvitation.updateMany({
      data: { expiresAt: new Date(0) },
    });
    await acceptLink(linus).expect(200);
    expect((await readLink().expect(200)).body.joined).toBe(true);
    expect(await members()).toHaveLength(2);
  });

  it('refuses an account with another address', async () => {
    const res = await acceptLink(eve).expect(403);

    expect(res.body.code).toBe('OTHER_ADDRESS');
    expect(await members()).toEqual([`${ADA} OWNER`]);
    expect(await verified(eve)).toBe(false);

    await acceptLink(linus).expect(200);
    await acceptLink(eve).expect(403);
  });

  it('finds and accepts the invitation from their boards', async () => {
    await confirmAddress(LINUS);

    expect(await received(linus)).toEqual([
      {
        id: invitationId,
        boardTitle: 'Launch',
        invitedBy: ADA,
        expiresAt: expect.any(String),
      },
    ]);
    const accept = () => linus.post(`/invitations/${invitationId}/accept`);
    expect((await accept().expect(200)).body).toEqual({ boardId });
    await accept().expect(200);

    expect(await received(linus)).toEqual([]);
    expect(await members()).toEqual([`${ADA} OWNER`, `${LINUS} EDITOR`]);
  });

  it('gives an address not confirmed no access to its invitations', async () => {
    expect(await received(linus)).toEqual([]);
    await linus.post(`/invitations/${invitationId}/accept`).expect(404);
    await linus.post(`/invitations/${invitationId}/decline`).expect(404);

    expect(await waiting()).toHaveLength(1);
    expect(await members()).toEqual([`${ADA} OWNER`]);
  });

  it("keeps someone else's invitation out of reach", async () => {
    await confirmAddress(EVE);

    expect(await received(eve)).toEqual([]);
    await eve.post(`/invitations/${invitationId}/accept`).expect(404);
    await eve.post(`/invitations/${invitationId}/decline`).expect(404);

    expect(await waiting()).toHaveLength(1);
    expect(await members()).toEqual([`${ADA} OWNER`]);
  });

  it('requires authentication, but to read and decline a link', async () => {
    await signedOut().get('/invitations').expect(401);
    await signedOut().post(`/invitations/${invitationId}/accept`).expect(401);
    await signedOut().post(`/invitations/${invitationId}/decline`).expect(401);
    await acceptLink(signedOut()).expect(401);
  });

  it.each<[string, () => Promise<unknown>]>([
    ['by the link, signed out', () => declineLink().expect(204)],
    [
      'from their boards',
      async () => {
        await confirmAddress(LINUS);
        await linus.post(`/invitations/${invitationId}/decline`).expect(204);
      },
    ],
  ])('declines %s', async (_, decline) => {
    await decline();

    expect(await waiting()).toEqual([]);
    await readLink().expect(400);
    await acceptLink(linus).expect(400);
    expect(await members()).toEqual([`${ADA} OWNER`]);
  });

  it('declining does nothing once they have joined', async () => {
    await acceptLink(linus).expect(200);

    await declineLink().expect(400);
    await linus.post(`/invitations/${invitationId}/decline`).expect(404);

    expect(await members()).toHaveLength(2);
  });

  it.each<[string, () => Promise<unknown>]>([
    [
      'expired',
      () =>
        prisma.boardInvitation.updateMany({ data: { expiresAt: new Date(0) } }),
    ],
    [
      'replaced by another',
      () =>
        ada
          .post(`/boards/${boardId}/invitations/${invitationId}/resend`)
          .expect(200),
    ],
    [
      'canceled',
      () =>
        ada
          .delete(`/boards/${boardId}/invitations/${invitationId}`)
          .expect(204),
    ],
    ['to a deleted board', () => ada.delete(`/boards/${boardId}`).expect(204)],
  ])('refuses a link %s', async (_, end) => {
    await end();

    await readLink().expect(400);
    await acceptLink(linus).expect(400);
    await declineLink().expect(400);

    expect((await linus.get('/boards').expect(200)).body).toEqual([]);
    expect(await verified(linus)).toBe(false);
  });

  it('an expired invitation is no longer among those received', async () => {
    await confirmAddress(LINUS);
    await prisma.boardInvitation.updateMany({
      data: { expiresAt: new Date(0) },
    });

    expect(await received(linus)).toEqual([]);
    await linus.post(`/invitations/${invitationId}/accept`).expect(404);
  });

  it('a removed member does not come back with the old link', async () => {
    await acceptLink(linus).expect(200);
    const { id } = (await linus.get('/auth/me').expect(200)).body as {
      id: string;
    };
    await ada.delete(`/boards/${boardId}/members/${id}`).expect(204);

    await readLink().expect(400);
    await acceptLink(linus).expect(400);
    await linus.post(`/invitations/${invitationId}/accept`).expect(404);
    await linus.get(`/boards/${boardId}`).expect(404);

    const again = await invite();
    await acceptLink(linus, again.token).expect(200);
  });

  it('a removed member does not come back with another invitation', async () => {
    await acceptLink(linus).expect(200);
    const { id } = await prisma.user.update({
      where: { email: LINUS },
      data: { email: 'torvalds@example.com' },
    });
    const other = await invite();
    await prisma.user.update({ where: { id }, data: { email: LINUS } });

    await ada.delete(`/boards/${boardId}/members/${id}`).expect(204);

    expect(await received(linus)).toEqual([]);
    await acceptLink(linus, other.token).expect(400);
    expect(await members()).toEqual([`${ADA} OWNER`]);
  });

  it('the owner who took the invited address stays the owner', async () => {
    await prisma.user.delete({ where: { email: LINUS } });
    await prisma.user.update({ where: { email: ADA }, data: { email: LINUS } });

    const res = await acceptLink(ada).expect(200);

    expect(res.body).toEqual({ boardId });
    expect((await ada.get(`/boards/${boardId}`)).body.role).toBe('OWNER');
    expect(await members()).toEqual([`${LINUS} OWNER`]);
    expect(await waiting()).toEqual([]);
  });

  it('an editor invited again at a new address stays on the board once', async () => {
    await acceptLink(linus).expect(200);
    await prisma.user.update({
      where: { email: LINUS },
      data: { email: 'torvalds@example.com' },
    });
    const again = await invite();
    await prisma.user.update({
      where: { email: 'torvalds@example.com' },
      data: { email: LINUS },
    });

    await acceptLink(linus, again.token).expect(200);

    expect(await members()).toEqual([`${ADA} OWNER`, `${LINUS} EDITOR`]);
    expect(await waiting()).toEqual([]);
  });
});
