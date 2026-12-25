import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse';
const NEW_PASSWORD = 'battery-staple';

describe('Account (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;

  // A fresh app per test: attempt counters live in the app's memory.
  beforeEach(async () => {
    app = await createTestApp();
    await resetDb(app);
    ada = await signUp(app, EMAIL);
  });

  afterEach(async () => {
    await app.close();
  });

  const login = (email: string, password: string) =>
    request(app.getHttpServer()).post('/auth/login').send({ email, password });

  const me = async (agent: TestAgent) =>
    (await agent.get('/auth/me').expect(200)).body as Record<string, string>;

  it.each([
    ['/auth/me', { firstName: 'Ada', lastName: 'King' }],
    ['/auth/email', { email: 'new@example.com', currentPassword: PASSWORD }],
    [
      '/auth/password',
      { currentPassword: PASSWORD, newPassword: NEW_PASSWORD },
    ],
  ])('PATCH %s requires authentication', async (route, body) => {
    await request(app.getHttpServer()).patch(route).send(body).expect(401);
  });

  describe('PATCH /auth/me', () => {
    it('saves the trimmed names, of this user only', async () => {
      const grace = await signUp(app, 'grace@example.com');

      const res = await ada
        .patch('/auth/me')
        .send({ firstName: ' Augusta ', lastName: ' King ' })
        .expect(200);

      expect(res.body).toMatchObject({
        email: EMAIL,
        firstName: 'Augusta',
        lastName: 'King',
      });
      expect(res.body).not.toHaveProperty('passwordHash');
      expect(await me(ada)).toEqual(res.body);
      expect(await me(grace)).toMatchObject({
        firstName: 'Ada',
        lastName: 'Lovelace',
      });
    });

    it.each([
      ['a blank name', { firstName: ' ', lastName: 'King' }],
      [
        'a name over 50 characters',
        { firstName: 'x'.repeat(51), lastName: 'K' },
      ],
      ['a missing name', { firstName: 'Ada' }],
      [
        'an email (it needs the password)',
        { firstName: 'Ada', lastName: 'King', email: 'new@example.com' },
      ],
    ])('returns 400 for %s', async (_label, body) => {
      await ada.patch('/auth/me').send(body).expect(400);
    });
  });

  describe('PATCH /auth/email', () => {
    const change = (email: string, currentPassword = PASSWORD) =>
      ada.patch('/auth/email').send({ email, currentPassword });

    it('changes the email, normalized: it is the one to sign in with', async () => {
      const res = await change('  New@Example.COM ').expect(200);

      expect(res.body.email).toBe('new@example.com');
      expect(res.body).not.toHaveProperty('passwordHash');
      await login('new@example.com', PASSWORD).expect(200);
      await login(EMAIL, PASSWORD).expect(401);
    });

    it('returns 403 for a wrong password and keeps the email', async () => {
      await change('new@example.com', 'wrong-password').expect(403);
      expect((await me(ada)).email).toBe(EMAIL);
    });

    it('returns 409 for an email already used and keeps the email', async () => {
      await signUp(app, 'grace@example.com');
      await change('grace@example.com').expect(409);
      expect((await me(ada)).email).toBe(EMAIL);
    });

    it('does not tell an email is used without the password', async () => {
      await signUp(app, 'grace@example.com');
      await change('grace@example.com', 'wrong-password').expect(403);
    });

    it('returns 400 for an invalid email', async () => {
      await change('not-an-email').expect(400);
    });
  });

  describe('PATCH /auth/password', () => {
    const change = (newPassword: string, currentPassword = PASSWORD) =>
      ada.patch('/auth/password').send({ currentPassword, newPassword });

    it('changes the password and signs out the other devices, not this one', async () => {
      const elsewhere = request.agent(app.getHttpServer());
      await elsewhere
        .post('/auth/login')
        .send({ email: EMAIL, password: PASSWORD })
        .expect(200);

      await change(NEW_PASSWORD).expect(204);

      await login(EMAIL, NEW_PASSWORD).expect(200);
      await login(EMAIL, PASSWORD).expect(401);
      await elsewhere.get('/auth/me').expect(401);
      await me(ada);
    });

    it('signs out no one when the change is refused', async () => {
      const elsewhere = request.agent(app.getHttpServer());
      await elsewhere
        .post('/auth/login')
        .send({ email: EMAIL, password: PASSWORD })
        .expect(200);

      await change(NEW_PASSWORD, 'wrong-password').expect(403);

      await me(elsewhere);
    });

    it('returns 403 for a wrong current password and keeps the password', async () => {
      await change(NEW_PASSWORD, 'wrong-password').expect(403);
      await login(EMAIL, PASSWORD).expect(200);
    });

    it('keeps the spaces of a password', async () => {
      await change('  spaced out  ').expect(204);
      await login(EMAIL, 'spaced out').expect(401);
      await login(EMAIL, '  spaced out  ').expect(200);
    });

    it.each([
      ['under 8 characters', 'x'.repeat(7)],
      ['over 128 characters', 'x'.repeat(129)],
    ])('returns 400 for a new password %s', async (_label, password) => {
      await change(password).expect(400);
    });
  });

  describe('attempt limit, shared with signing in', () => {
    const wrongPassword = () =>
      ada
        .patch('/auth/password')
        .send({ currentPassword: 'wrong-password', newPassword: NEW_PASSWORD });
    const wrongEmail = () =>
      ada
        .patch('/auth/email')
        .send({ email: 'new@example.com', currentPassword: 'wrong-password' });

    it('blocks after five wrong passwords, both routes together', async () => {
      for (let i = 0; i < 3; i++) await wrongPassword().expect(403);
      for (let i = 0; i < 2; i++) await wrongEmail().expect(403);

      const res = await ada
        .patch('/auth/password')
        .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD })
        .expect(429);

      expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
      await login(EMAIL, PASSWORD).expect(429);
    });

    it('starts over after the right password, even for an email already used', async () => {
      await signUp(app, 'grace@example.com');
      for (let i = 0; i < 4; i++) await wrongPassword().expect(403);
      await ada
        .patch('/auth/email')
        .send({ email: 'grace@example.com', currentPassword: PASSWORD })
        .expect(409);

      for (let i = 0; i < 4; i++) await wrongPassword().expect(403);
      await login(EMAIL, PASSWORD).expect(200);
    });
  });
});
