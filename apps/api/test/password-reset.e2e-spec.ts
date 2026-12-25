import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { AuthService } from '../src/auth/auth.service.js';
import { hashToken } from '../src/auth/link-token.js';
import { PasswordResetService } from '../src/auth/password-reset.service.js';
import type { User } from '../src/generated/prisma/client.js';
import { MailTimeout } from '../src/mail/mailer.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, TestMailer } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse';
const NEW_PASSWORD = 'battery-staple';

describe('Forgotten password (e2e)', () => {
  let app: INestApplication<App>;
  let mailer: TestMailer;
  let ada: TestAgent;

  // A fresh app per test: request counters live in the app's memory.
  beforeEach(async () => {
    mailer = new TestMailer();
    app = await createTestApp(mailer);
    await resetDb(app);
    ada = await signUp(app, EMAIL);
  });

  afterEach(async () => {
    await app.close();
  });

  const forgot = (email = EMAIL, locale = 'en', ip = '203.0.113.1') =>
    request(app.getHttpServer())
      .post('/auth/forgot-password')
      .set('X-Forwarded-For', ip)
      .send({ email, locale });

  const reset = (token: string, password = NEW_PASSWORD) =>
    request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token, password });

  const login = (password: string, email = EMAIL, ip = '203.0.113.1') =>
    request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password });

  /** Emails leave after the answer: waits for the count expected. */
  const emails = async (count: number) => {
    // Signing up sends its own email.
    const links = () =>
      mailer.sent.filter(({ text }) => text.includes('/reset-password#'));
    await vi.waitFor(() => expect(links()).toHaveLength(count));
    return links();
  };

  const tokenIn = (text: string) => /#token=([\w-]+)/.exec(text)![1]!;

  /** Asks for a link as the nth email of the test, and returns its token. */
  async function askForToken(nth = 1): Promise<string> {
    await forgot().expect(202);
    return tokenIn((await emails(nth))[nth - 1]!.text);
  }

  it('emails a link that sets a new password', async () => {
    await forgot(' ADA@example.com ').expect(202);
    const [mail] = await emails(1);
    expect(mail!.to).toBe(EMAIL);
    expect(mail!.subject).toBe('Reset your Kanbase password');
    const link = /http:\/\/localhost:3001\/reset-password#token=[\w-]+/;
    expect(mail!.text).toMatch(link);
    expect(mail!.html).toMatch(link);

    await reset(tokenIn(mail!.text)).expect(204);

    await login(PASSWORD).expect(401);
    await login(NEW_PASSWORD).expect(200);
  });

  it('writes the email in French when asked', async () => {
    await forgot(EMAIL, 'fr').expect(202);

    expect((await emails(1))[0]!.subject).toBe(
      'Réinitialisez votre mot de passe Kanbase',
    );
  });

  it('answers the same for an unknown email, and sends nothing', async () => {
    const unknown = await forgot('nobody@example.com').expect(202);
    const known = await forgot().expect(202);

    expect(unknown.body).toEqual(known.body);
    expect((await emails(1))[0]!.to).toBe(EMAIL);
  });

  it('keeps no usable token in the database', async () => {
    const token = await askForToken();

    const [row] = await app.get(PrismaService).passwordResetToken.findMany();

    expect(row!.tokenHash).not.toContain(token);
  });

  it('uses a link once, even sent twice at the same time', async () => {
    const token = await askForToken();

    const answers = await Promise.all([
      reset(token, 'first-password'),
      reset(token, 'second-password'),
    ]);

    expect(answers.map((res) => res.status)).toEqual(
      expect.arrayContaining([204, 400]),
    );
    await reset(token).expect(400);
  });

  it('confirms the address: its owner reads the emails', async () => {
    await reset(await askForToken()).expect(204);

    const res = await login(NEW_PASSWORD).expect(200);
    expect(res.body).toMatchObject({ emailVerified: true });
  });

  it('refuses an expired link', async () => {
    const token = await askForToken();
    await app.get(PrismaService).passwordResetToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await reset(token).expect(400);
    await login(PASSWORD).expect(200);
  });

  it('gives a link one hour', async () => {
    const before = Date.now();
    await askForToken();

    const [row] = await app.get(PrismaService).passwordResetToken.findMany();

    const hour = 60 * 60 * 1000;
    expect(row!.expiresAt.getTime()).toBeGreaterThanOrEqual(before + hour);
    expect(row!.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + hour);
  });

  it('refuses an unknown link, and a password too short without using the link', async () => {
    await reset('unknown').expect(400);

    const token = await askForToken();
    await reset(token, 'short').expect(400);
    await reset(token).expect(204);
  });

  it('cancels the previous link when a new one is asked for', async () => {
    const first = await askForToken(1);
    const second = await askForToken(2);

    await reset(first).expect(400);
    await reset(second).expect(204);
  });

  it.each([
    ['/auth/email', { email: 'new@example.com', currentPassword: PASSWORD }],
    [
      '/auth/password',
      { currentPassword: PASSWORD, newPassword: 'chosen-while-signed-in' },
    ],
  ])('cancels the link after PATCH %s', async (route, body) => {
    const token = await askForToken();
    const res = await ada.patch(route).send(body);
    expect(res.ok).toBe(true);

    await reset(token).expect(400);
  });

  it.each([
    [
      'password',
      (auth: AuthService, user: User) => auth.changePassword(user, 'intruder'),
    ],
    [
      'email',
      (auth: AuthService, user: User) =>
        auth.replaceEmail(user, 'intruder@example.com'),
    ],
  ])('wins over a change of %s begun before it', async (_, change) => {
    // As the guard read it, before the slow check of the old password.
    const stale = await app
      .get(PrismaService)
      .user.findUniqueOrThrow({ where: { email: EMAIL } });
    await reset(await askForToken()).expect(204);

    await expect(change(app.get(AuthService), stale)).rejects.toMatchObject({
      status: 401,
    });

    await login(NEW_PASSWORD).expect(200);
  });

  it('sends nothing to an address replaced while the link was prepared', async () => {
    const prisma = app.get(PrismaService);
    const stale = await prisma.user.findUniqueOrThrow({
      where: { email: EMAIL },
    });
    await prisma.user.update({
      where: { id: stale.id },
      data: { email: 'new@example.com' },
    });
    vi.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce(stale as never);

    await app.get(PasswordResetService).sendLink(EMAIL, 'en');

    await emails(0);
    expect(await prisma.passwordResetToken.count()).toBe(0);
  });

  it('signs out every session of the account, and no other', async () => {
    const grace = await signUp(app, 'grace@example.com');
    await reset(await askForToken()).expect(204);

    await ada.get('/auth/me').expect(401);
    await grace.get('/auth/me').expect(200);
    await login(PASSWORD, 'grace@example.com').expect(200);

    await ada
      .post('/auth/login')
      .send({ email: EMAIL, password: NEW_PASSWORD })
      .expect(200);
    await ada.get('/auth/me').expect(200);
  });

  it('keeps the sessions opened before they had a version, until a reset', async () => {
    const { id } = (await ada.get('/auth/me').expect(200)).body as {
      id: string;
    };
    const old = await app
      .get(JwtService, { strict: false })
      .signAsync({ sub: id });
    const me = () =>
      request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', `access_token=${old}`);

    await me().expect(200);
    await reset(await askForToken()).expect(204);
    await me().expect(401);
  });

  it('lets someone blocked by failed sign-ins in with the new password', async () => {
    for (let i = 0; i < 5; i++) await login('wrong-password').expect(401);
    await login(PASSWORD).expect(429);

    await reset(await askForToken()).expect(204);

    await login(NEW_PASSWORD).expect(200);
  });

  it('unblocks the device where the sign-ins failed, not only the one of the link', async () => {
    const computer = '198.51.100.7';
    for (let i = 0; i < 5; i++)
      await login('wrong-password', EMAIL, computer).expect(401);

    await reset(await askForToken()).expect(204);

    await login(NEW_PASSWORD, EMAIL, computer).expect(200);
  });

  // An intruder must not use up the emails the owner needs to come back.
  it('counts the emails afresh once a new password canceled their links', async () => {
    for (let i = 0; i < 3; i++) await askForToken(i + 1);
    await ada
      .patch('/auth/password')
      .send({ currentPassword: PASSWORD, newPassword: 'chosen-by-intruder' })
      .expect(204);

    await reset(await askForToken(4)).expect(204);

    await login(NEW_PASSWORD).expect(200);
  });

  it('keeps the previous link, and counts nothing, when the email could not leave', async () => {
    const token = await askForToken();
    const send = mailer.send.bind(mailer);
    let failed = 0;
    mailer.send = () => {
      failed += 1;
      return Promise.reject(new Error('Resend answered 500'));
    };
    for (let i = 1; i <= 3; i++) {
      await forgot().expect(202);
      await vi.waitFor(() => expect(failed).toBe(i));
    }
    mailer.send = send;

    await vi.waitFor(async () => {
      const row = await app.get(PrismaService).passwordResetToken.findFirst();
      expect(row?.tokenHash).toBe(hashToken(token));
    });
    const second = await askForToken(2);
    await reset(token).expect(400);
    await reset(second).expect(204);
  });

  it('keeps the link of an email that may have left, unanswered', async () => {
    const send = mailer.send.bind(mailer);
    mailer.send = async (mail) => {
      await send(mail);
      throw new MailTimeout();
    };

    await reset(await askForToken()).expect(204);
  });

  it('sends at most 3 emails an hour to an address, answering the same', async () => {
    await signUp(app, 'grace@example.com');
    for (let i = 0; i < 3; i++) await askForToken(i + 1);
    await forgot().expect(202);
    // Another account's email, asked last, comes right after the third.
    await forgot('grace@example.com').expect(202);

    expect((await emails(4))[3]!.to).toBe('grace@example.com');
  });

  it('refuses an 11th request in an hour from the same IP only', async () => {
    for (let i = 0; i < 10; i++)
      await forgot(`nobody${i}@example.com`).expect(202);

    const res = await forgot('nobody@example.com').expect(429);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    await forgot('nobody@example.com', 'en', '198.51.100.7').expect(202);
  });

  it('answers 503 when no email can be sent', async () => {
    mailer.available = false;

    await forgot().expect(503);
  });
});
