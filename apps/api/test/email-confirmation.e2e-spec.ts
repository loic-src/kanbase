import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import type { Mail } from '../src/mail/mailer.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp, TestMailer } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse';

describe('Email confirmation (e2e)', () => {
  let app: INestApplication<App>;
  let mailer: TestMailer;

  // A fresh app per test: request counters live in the app's memory.
  beforeEach(async () => {
    mailer = new TestMailer();
    app = await createTestApp(mailer);
    await resetDb(app);
  });

  afterEach(async () => {
    await app.close();
  });

  const register = (email = EMAIL, language = 'en', ip = '203.0.113.1') =>
    request(app.getHttpServer())
      .post('/auth/register')
      .set('X-Forwarded-For', ip)
      .set('Accept-Language', language)
      .send({
        email,
        password: PASSWORD,
        firstName: 'Ada',
        lastName: 'Lovelace',
      });

  const confirm = (token: string) =>
    request(app.getHttpServer()).post('/auth/email/confirm').send({ token });

  const resend = (agent: TestAgent) => agent.post('/auth/email/confirmation');

  const changeEmail = (agent: TestAgent, email: string) =>
    agent.patch('/auth/email').send({ email, currentPassword: PASSWORD });

  const verified = async (agent: TestAgent) =>
    ((await agent.get('/auth/me').expect(200)).body as Record<string, unknown>)
      .emailVerified;

  /** Emails leave after the answer: waits for the nth, the first being 1. */
  async function email(nth: number): Promise<Mail> {
    await vi.waitFor(() =>
      expect(mailer.sent.length).toBeGreaterThanOrEqual(nth),
    );
    return mailer.sent[nth - 1]!;
  }

  const tokenIn = (mail: Mail) =>
    /http:\/\/localhost:3001\/confirm-email#token=([\w-]+)/.exec(
      mail.text,
    )![1]!;

  it('welcomes a new account with a link that confirms its address', async () => {
    const ada = await signUp(app, EMAIL);
    expect(await verified(ada)).toBe(false);
    const mail = await email(1);
    expect(mail.to).toBe(EMAIL);
    expect(mail.subject).toBe('Welcome to Kanbase: confirm your address');
    // Anyone can sign up with this address: not a word of theirs in it.
    expect(mail.text + mail.html).not.toContain('Lovelace');

    // Signed out, as from another device.
    const res = await confirm(tokenIn(mail)).expect(200);

    expect(res.body).toEqual({ email: EMAIL });
    expect(await verified(ada)).toBe(true);
  });

  it.each([
    ['fr', 'Bienvenue sur Kanbase : confirmez votre adresse'],
    [
      'fr-CA,fr;q=0.9,en;q=0.8',
      'Bienvenue sur Kanbase : confirmez votre adresse',
    ],
    ['de', 'Welcome to Kanbase: confirm your address'],
  ])('writes in the language asked for: %s', async (language, subject) => {
    await register(EMAIL, language).expect(201);

    expect((await email(1)).subject).toBe(subject);
  });

  it('says the address is confirmed when the link is opened again', async () => {
    await register().expect(201);
    const token = tokenIn(await email(1));

    const answers = await Promise.all([confirm(token), confirm(token)]);

    expect(answers.map((res) => res.status)).toEqual([200, 200]);
    await confirm(token).expect(200);
  });

  it('refuses an unknown or expired link', async () => {
    const ada = await signUp(app, EMAIL);
    const token = tokenIn(await email(1));
    await app.get(PrismaService).emailConfirmation.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await confirm('unknown').expect(400);
    await confirm(token).expect(400);
    expect(await verified(ada)).toBe(false);
  });

  it('confirms the account of the link only', async () => {
    const ada = await signUp(app, EMAIL);
    const adaToken = tokenIn(await email(1));
    const grace = await signUp(app, 'grace@example.com');

    await confirm(adaToken).expect(200);

    expect(await verified(ada)).toBe(true);
    expect(await verified(grace)).toBe(false);
  });

  it('signs up all the same when no email can leave', async () => {
    mailer.available = false;
    const ada = await signUp(app, EMAIL);
    expect(await verified(ada)).toBe(false);

    mailer.available = true;
    mailer.send = () => Promise.reject(new Error('Resend answered 500'));
    await register('grace@example.com').expect(201);
  });

  it('stops writing after 10 sign-ups an hour from an IP, not signing up', async () => {
    for (let i = 0; i < 11; i++)
      await register(`user${i}@example.com`).expect(201);
    await register('elsewhere@example.com', 'en', '198.51.100.7').expect(201);

    expect((await email(11)).to).toBe('elsewhere@example.com');
  });

  describe('POST /auth/email/confirmation', () => {
    it('requires authentication', async () => {
      await request(app.getHttpServer())
        .post('/auth/email/confirmation')
        .expect(401);
    });

    it('sends a new link, which replaces the first', async () => {
      const ada = await signUp(app, EMAIL);
      const first = tokenIn(await email(1));

      await resend(ada).set('Accept-Language', 'fr').expect(204);
      const mail = await email(2);

      expect(mail.to).toBe(EMAIL);
      expect(mail.subject).toBe('Confirmez votre adresse email');
      await confirm(first).expect(400);
      await confirm(tokenIn(mail)).expect(200);
    });

    it('sends nothing once the address is confirmed', async () => {
      const ada = await signUp(app, EMAIL);
      await confirm(tokenIn(await email(1))).expect(200);

      await resend(ada).expect(204);

      expect(mailer.sent).toHaveLength(1);
    });

    it('sends at most 3 an hour, per account, saying how long to wait', async () => {
      const ada = await signUp(app, EMAIL);
      const grace = await signUp(app, 'grace@example.com');
      for (let i = 0; i < 3; i++) await resend(ada).expect(204);

      const res = await resend(ada).expect(429);

      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      await resend(grace).expect(204);
    });

    it('answers 503 when the email could not leave', async () => {
      const ada = await signUp(app, EMAIL);
      mailer.available = false;
      await resend(ada).expect(503);

      mailer.available = true;
      mailer.send = () => Promise.reject(new Error('Resend answered 500'));
      await resend(ada).expect(503);
    });
  });

  describe('changing the email', () => {
    it('has the new address to confirm, by a link sent there', async () => {
      const ada = await signUp(app, EMAIL);
      const first = tokenIn(await email(1));
      await confirm(first).expect(200);

      const res = await changeEmail(ada, 'new@example.com').expect(200);

      expect(res.body).toMatchObject({ emailVerified: false });
      const mail = await email(2);
      expect(mail.to).toBe('new@example.com');
      // The old address's link says nothing about the new one.
      await confirm(first).expect(400);
      expect(await verified(ada)).toBe(false);
      await confirm(tokenIn(mail)).expect(200);
      expect(await verified(ada)).toBe(true);
    });

    it('keeps the address confirmed when it stays the same', async () => {
      const ada = await signUp(app, EMAIL);
      await confirm(tokenIn(await email(1))).expect(200);

      const res = await changeEmail(ada, ' ADA@example.com ').expect(200);

      expect(res.body).toMatchObject({ emailVerified: true });
      expect(mailer.sent).toHaveLength(1);
    });
  });
});
