import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { AuthService } from '../src/auth/auth.service.js';
import { EmailConfirmationService } from '../src/auth/email-confirmation.service.js';
import { type Mail, MailTimeout } from '../src/mail/mailer.js';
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
    const NEW = 'new@example.com';

    const login = (address: string, password = PASSWORD) =>
      request(app.getHttpServer())
        .post('/auth/login')
        .send({ email: address, password });

    const cancel = (agent: TestAgent) =>
      agent.delete('/auth/email/confirmation');

    const me = async (agent: TestAgent) =>
      (await agent.get('/auth/me').expect(200)).body as Record<string, unknown>;

    /** An account whose address is confirmed: one email sent so far. */
    async function confirmedAccount() {
      const agent = await signUp(app, EMAIL);
      await confirm(tokenIn(await email(1))).expect(200);
      return agent;
    }

    /** Asks for the change, and returns the token sent to the new address. */
    async function askForChange(agent: TestAgent, address = NEW) {
      await changeEmail(agent, address).expect(200);
      return tokenIn(mailer.sent.findLast(({ to }) => to === address)!);
    }

    it('waits for the new address to be confirmed', async () => {
      const ada = await confirmedAccount();

      const res = await changeEmail(ada, ' New@example.com ').expect(200);

      const pending = { email: EMAIL, emailVerified: true, pendingEmail: NEW };
      expect(res.body).toMatchObject(pending);
      expect(await me(ada)).toMatchObject(pending);
      await login(NEW).expect(401);
      await login(EMAIL).expect(200);

      const token = tokenIn(mailer.sent.find(({ to }) => to === NEW)!);
      const answer = await confirm(token).expect(200);

      expect(answer.body).toEqual({ email: NEW });
      expect(await me(ada)).toMatchObject({
        email: NEW,
        emailVerified: true,
        pendingEmail: null,
      });
      await login(EMAIL).expect(401);
      await login(NEW).expect(200);
      // Opened again, as for a first confirmation.
      await confirm(token).expect(200);
    });

    it('warns the current address first, without quoting the new one', async () => {
      const ada = await confirmedAccount();
      await askForChange(ada);

      const warning = await email(2);

      expect(warning.to).toBe(EMAIL);
      expect(warning.subject).toBe('Your Kanbase email is about to change');
      expect(warning.text).toContain('http://localhost:3001/forgot-password');
      expect(warning.text + warning.html).not.toContain(NEW);
    });

    it('confirms once for two clicks at the same time', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);

      const answers = await Promise.all([confirm(token), confirm(token)]);

      expect(answers.map((res) => res.status)).toEqual([200, 200]);
      expect((await me(ada)).email).toBe(NEW);
    });

    it('sends the link again to the new address', async () => {
      const ada = await confirmedAccount();
      const first = await askForChange(ada);
      await email(3);

      await resend(ada).expect(204);

      const mail = await email(4);
      expect(mail.to).toBe(NEW);
      await confirm(first).expect(400);
      await confirm(tokenIn(mail)).expect(200);
      expect((await me(ada)).email).toBe(NEW);
    });

    it('keeps only the latest of two changes', async () => {
      const ada = await confirmedAccount();
      const first = await askForChange(ada, 'typo@example.com');
      const second = await askForChange(ada);

      await confirm(first).expect(400);
      await confirm(second).expect(200);
      expect((await me(ada)).email).toBe(NEW);
    });

    it('forgets a change left unconfirmed for a day', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);
      await app.get(PrismaService).emailConfirmation.updateMany({
        data: { expiresAt: new Date(Date.now() - 1000) },
      });

      expect(await me(ada)).toMatchObject({ email: EMAIL, pendingEmail: null });
      await confirm(token).expect(400);
    });

    it('refuses the link when another account took the address since', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);
      const grace = await signUp(app, NEW);

      await confirm(token).expect(400);

      expect((await me(ada)).email).toBe(EMAIL);
      expect(await me(grace)).toMatchObject({
        email: NEW,
        emailVerified: false,
      });
    });

    it('is canceled by its owner only', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);
      const grace = await signUp(app, 'grace@example.com');

      await request(app.getHttpServer())
        .delete('/auth/email/confirmation')
        .expect(401);
      await cancel(grace).expect(204);
      expect((await me(ada)).pendingEmail).toBe(NEW);

      await cancel(ada).expect(204);
      expect((await me(ada)).pendingEmail).toBeNull();
      await confirm(token).expect(400);
      expect((await me(ada)).email).toBe(EMAIL);
    });

    it('canceling leaves the link of a first confirmation', async () => {
      const ada = await signUp(app, EMAIL);
      await cancel(ada).expect(204);

      await confirm(tokenIn(await email(1))).expect(200);
    });

    // Someone who got into the account must not keep it that way.
    it('is canceled by changing the password', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);

      await ada
        .patch('/auth/password')
        .send({ currentPassword: PASSWORD, newPassword: 'battery-staple' })
        .expect(204);

      expect((await me(ada)).pendingEmail).toBeNull();
      await confirm(token).expect(400);
    });

    it('is canceled by resetting the password', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);
      await email(3);
      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: EMAIL })
        .expect(202);
      const link = /reset-password#token=([\w-]+)/.exec((await email(4)).text)!;

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: link[1], password: 'battery-staple' })
        .expect(204);

      await confirm(token).expect(400);
      await login(EMAIL, 'battery-staple').expect(200);
    });

    it('cancels a "forgot password" link once it takes effect', async () => {
      const ada = await confirmedAccount();
      await request(app.getHttpServer())
        .post('/auth/forgot-password')
        .send({ email: EMAIL })
        .expect(202);
      const link = /reset-password#token=([\w-]+)/.exec((await email(2)).text)!;
      await confirm(await askForChange(ada)).expect(200);

      await request(app.getHttpServer())
        .post('/auth/reset-password')
        .send({ token: link[1], password: 'battery-staple' })
        .expect(400);
    });

    it('answers 409 for an address already used, writing to no one', async () => {
      const ada = await confirmedAccount();
      await signUp(app, 'grace@example.com');
      await email(2);

      await changeEmail(ada, 'grace@example.com').expect(409);

      expect((await me(ada)).pendingEmail).toBeNull();
      expect(mailer.sent).toHaveLength(2);
    });

    it('changes nothing when the email could not leave', async () => {
      const ada = await confirmedAccount();
      const first = await askForChange(ada);
      await email(3);

      mailer.send = () => Promise.reject(new Error('Resend answered 500'));
      await changeEmail(ada, 'other@example.com').expect(503);
      mailer.available = false;
      await changeEmail(ada, 'other@example.com').expect(503);

      expect((await me(ada)).pendingEmail).toBe(NEW);
      await confirm(first).expect(200);
    });

    it('does not go ahead when the current address could not be warned', async () => {
      const ada = await confirmedAccount();
      const send = mailer.send.bind(mailer);
      mailer.send = (mail) =>
        mail.to === EMAIL
          ? Promise.reject(new Error('Resend answered 429'))
          : send(mail);

      await changeEmail(ada, NEW).expect(503);

      expect((await me(ada)).pendingEmail).toBeNull();
      expect(mailer.sent).toHaveLength(1);
    });

    it('keeps the link of an email that may have left, unanswered', async () => {
      const ada = await confirmedAccount();
      const send = mailer.send.bind(mailer);
      mailer.send = async (mail) => {
        await send(mail);
        if (mail.to === NEW) throw new MailTimeout();
      };

      await confirm(await askForChange(ada)).expect(200);

      expect((await me(ada)).email).toBe(NEW);
    });

    it('does not count the attempts that sent nothing', async () => {
      const ada = await confirmedAccount();
      const send = mailer.send.bind(mailer);
      mailer.send = () => Promise.reject(new Error('Resend answered 500'));
      for (let i = 0; i < 4; i++) await changeEmail(ada, NEW).expect(503);

      mailer.send = send;
      await changeEmail(ada, NEW).expect(200);
    });

    it('a failed request leaves the one that succeeded meanwhile', async () => {
      const ada = await confirmedAccount();
      const send = mailer.send.bind(mailer);
      let failSlowOne!: (error: Error) => void;
      mailer.send = (mail) =>
        mail.to === 'slow@example.com'
          ? new Promise((_, reject) => (failSlowOne = reject))
          : send(mail);
      const slow = changeEmail(ada, 'slow@example.com').then((res) => res);
      await vi.waitFor(() => expect(failSlowOne).toBeDefined());
      const token = await askForChange(ada);

      failSlowOne(new Error('timeout'));

      expect((await slow).status).toBe(503);
      await confirm(token).expect(200);
    });

    it('refuses a request begun before the password was changed', async () => {
      const ada = await confirmedAccount();
      // As the guard read it, before the slow check of the password.
      const stale = await app
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { email: EMAIL } });
      await ada
        .patch('/auth/password')
        .send({ currentPassword: PASSWORD, newPassword: 'battery-staple' })
        .expect(204);

      await expect(
        app.get(EmailConfirmationService).askForChange(stale, NEW, 'en'),
      ).rejects.toMatchObject({ status: 401 });

      expect((await me(ada)).pendingEmail).toBeNull();
    });

    it('takes a link opened meanwhile for a success, not for an address taken', async () => {
      const ada = await confirmedAccount();
      const token = await askForChange(ada);
      const stale = await app
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { email: EMAIL } });
      await confirm(token).expect(200);

      // As the guard read it, just before the confirmation.
      await expect(
        app.get(EmailConfirmationService).sendAgain(stale, 'en'),
      ).resolves.toBeNull();

      expect(mailer.sent).toHaveLength(3);
      await confirm(token).expect(200);
    });

    it('does not bring back a change canceled while its link was sent again', async () => {
      const ada = await confirmedAccount();
      await askForChange(ada);
      const service = app.get(EmailConfirmationService);
      const user = await app
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { email: EMAIL } });
      // Read as pending, just before the cancellation.
      vi.spyOn(service, 'pendingEmail').mockResolvedValueOnce(NEW);
      await cancel(ada).expect(204);

      await expect(service.sendAgain(user, 'en')).resolves.toBeNull();

      expect((await me(ada)).pendingEmail).toBeNull();
      expect(mailer.sent).toHaveLength(3);
    });

    it('sends nothing to an address replaced meanwhile, whose link would end the new one', async () => {
      const ada = await signUp(app, EMAIL);
      await email(1);
      const stale = await app
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { email: EMAIL } });
      await changeEmail(ada, NEW).expect(200);
      const token = tokenIn(await email(2));

      await app.get(EmailConfirmationService).sendAgain(stale, 'en');

      expect(mailer.sent).toHaveLength(2);
      await confirm(token).expect(200);
    });

    it('waits all the same when the current address is confirmed meanwhile', async () => {
      const ada = await signUp(app, EMAIL);
      const token = tokenIn(await email(1));
      const auth = app.get(AuthService);
      const check = auth.checkPassword.bind(auth);
      // Its link is opened while the password is being checked.
      vi.spyOn(auth, 'checkPassword').mockImplementationOnce(
        async (...args) => {
          await check(...args);
          await confirm(token).expect(200);
        },
      );

      const res = await changeEmail(ada, NEW).expect(200);

      expect(res.body).toMatchObject({
        email: EMAIL,
        emailVerified: true,
        pendingEmail: NEW,
      });
      expect((await email(2)).to).toBe(EMAIL);
    });

    it('drops the change instead of sending again to an address taken since', async () => {
      const ada = await confirmedAccount();
      await askForChange(ada);
      await signUp(app, NEW);
      await email(4);

      await resend(ada).expect(409);

      expect((await me(ada)).pendingEmail).toBeNull();
      expect(mailer.sent).toHaveLength(4);
    });

    it('counts in the 3 links an hour', async () => {
      const ada = await confirmedAccount();
      await askForChange(ada);
      for (let i = 0; i < 2; i++) await resend(ada).expect(204);

      const res = await changeEmail(ada, 'other@example.com').expect(429);

      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      expect((await me(ada)).pendingEmail).toBe(NEW);
    });

    it('replaces at once an address never confirmed, without warning it', async () => {
      const ada = await signUp(app, EMAIL);
      const first = tokenIn(await email(1));

      const res = await changeEmail(ada, NEW).expect(200);

      expect(res.body).toMatchObject({
        email: NEW,
        emailVerified: false,
        pendingEmail: null,
      });
      const mail = await email(2);
      expect(mail.to).toBe(NEW);
      // The first address's link says nothing about the new one.
      await confirm(first).expect(400);
      expect(await me(ada)).toMatchObject({ email: NEW, emailVerified: false });
      await confirm(tokenIn(mail)).expect(200);
      expect(await verified(ada)).toBe(true);
      expect(mailer.sent).toHaveLength(2);
    });

    it('never goes back to a replaced address, even with no new link', async () => {
      const ada = await signUp(app, EMAIL);
      const first = tokenIn(await email(1));
      mailer.available = false;
      await changeEmail(ada, NEW).expect(200);

      await confirm(first).expect(400);

      expect(await me(ada)).toMatchObject({ email: NEW, pendingEmail: null });
    });

    it('keeps the address confirmed when it stays the same', async () => {
      const ada = await confirmedAccount();

      const res = await changeEmail(ada, ' ADA@example.com ').expect(200);

      expect(res.body).toMatchObject({
        emailVerified: true,
        pendingEmail: null,
      });
      expect(mailer.sent).toHaveLength(1);
    });
  });
});
