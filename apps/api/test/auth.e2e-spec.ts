import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { resetDb } from './support/db.js';

const credentials = { email: 'ada@example.com', password: 'correct-horse' };
const names = { firstName: 'Ada', lastName: 'Lovelace' };
const registration = { ...credentials, ...names };

function sessionCookie(res: request.Response): string | undefined {
  const cookies = res.headers['set-cookie'] as unknown as string[] | undefined;
  return cookies?.find((c) => c.startsWith('access_token='));
}

describe('Auth (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('POST /auth/register', () => {
    it('creates the user and returns it without the password hash', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(registration)
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        email: 'ada@example.com',
        emailVerified: false,
        pendingEmail: null,
        firstName: 'Ada',
        lastName: 'Lovelace',
        createdAt: expect.any(String),
      });
    });

    it('sets an httpOnly, sameSite=lax session cookie valid for 7 days', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send(registration)
        .expect(201);

      const cookie = sessionCookie(res);
      expect(cookie).toBeDefined();
      expect(cookie).toMatch(/HttpOnly/);
      expect(cookie).toMatch(/SameSite=Lax/);
      expect(cookie).toMatch(/Path=\//);
      expect(cookie).toMatch(/Max-Age=604800/);
      // Not secure outside production, so it works over http://localhost.
      expect(cookie).not.toMatch(/Secure/);
    });

    it('stores the password hashed with argon2id', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(registration)
        .expect(201);

      const user = await app
        .get(PrismaService)
        .user.findUniqueOrThrow({ where: { email: credentials.email } });
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('normalizes the email to lowercase without surrounding spaces', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...registration, email: '  Ada@Example.COM ' })
        .expect(201);

      expect(res.body.email).toBe('ada@example.com');
    });

    it('returns 409 when the email is already used', async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(registration)
        .expect(201);

      await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...registration, email: 'ADA@example.com' })
        .expect(409);
    });

    it('trims the first and last names', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/register')
        .send({ ...credentials, firstName: '  Ada ', lastName: ' Lovelace  ' })
        .expect(201);

      expect(res.body).toMatchObject(names);
    });

    it.each([
      [
        'an invalid email',
        { ...names, email: 'not-an-email', password: 'correct-horse' },
      ],
      [
        'an email with quotes, which could hold any text',
        { ...registration, email: '"<b>win</b> at evil.com"@evil.com' },
      ],
      [
        'a password under 8 characters',
        { ...names, email: 'a@b.co', password: 'short' },
      ],
      [
        'a character the database refuses',
        { ...registration, firstName: 'Ada\u0000' },
      ],
      ['a missing password', { ...names, email: 'a@b.co' }],
      [
        'a password over 128 characters',
        { ...names, email: 'a@b.co', password: 'x'.repeat(129) },
      ],
      ['a missing first name', { ...credentials, lastName: 'Lovelace' }],
      ['a missing last name', { ...credentials, firstName: 'Ada' }],
      ['a blank first name', { ...registration, firstName: '   ' }],
      ['a null last name', { ...registration, lastName: null }],
      [
        'a first name over 50 characters',
        { ...registration, firstName: 'x'.repeat(51) },
      ],
      [
        'a last name over 50 characters',
        { ...registration, lastName: 'x'.repeat(51) },
      ],
      ['a non-string first name', { ...registration, firstName: 42 }],
      ['an unknown property', { ...registration, isAdmin: true }],
    ])('returns 400 for %s', async (_label, body) => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(body)
        .expect(400);
    });
  });

  describe('POST /auth/login', () => {
    beforeEach(async () => {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send(registration)
        .expect(201);
    });

    it('returns the user and sets the session cookie', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...credentials, email: 'Ada@example.com' })
        .expect(200);

      expect(res.body).toEqual({
        id: expect.any(String),
        email: 'ada@example.com',
        emailVerified: false,
        pendingEmail: null,
        firstName: 'Ada',
        lastName: 'Lovelace',
        createdAt: expect.any(String),
      });
      expect(sessionCookie(res)).toBeDefined();
    });

    it('returns 401 for a wrong password', async () => {
      const res = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...credentials, password: 'wrong-password' })
        .expect(401);

      expect(sessionCookie(res)).toBeUndefined();
    });

    it('takes a password too short to be one for a wrong password', async () => {
      await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...credentials, password: 'short' })
        .expect(401);
    });

    it('returns the same 401 for an unknown email', async () => {
      const wrongPassword = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...credentials, password: 'wrong-password' });
      const unknownEmail = await request(app.getHttpServer())
        .post('/auth/login')
        .send({ ...credentials, email: 'nobody@example.com' })
        .expect(401);

      // Same response: the API does not reveal which emails have an account.
      expect(unknownEmail.body).toEqual(wrongPassword.body);
    });
  });

  describe('GET /auth/me', () => {
    it('returns 401 without a session cookie', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('returns the current user with a valid session', async () => {
      const agent = request.agent(app.getHttpServer());
      await agent.post('/auth/register').send(registration).expect(201);

      const res = await agent.get('/auth/me').expect(200);

      expect(res.body).toEqual({
        id: expect.any(String),
        email: 'ada@example.com',
        emailVerified: false,
        pendingEmail: null,
        firstName: 'Ada',
        lastName: 'Lovelace',
        createdAt: expect.any(String),
      });
    });

    it('returns 401 with a token signed by another secret', async () => {
      const forged = new JwtService({
        secret: 'another-secret-another-secret-another',
      }).sign({ sub: '00000000-0000-0000-0000-000000000000' });

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', `access_token=${forged}`)
        .expect(401);
    });

    it('returns 401 with an expired token', async () => {
      const agent = request.agent(app.getHttpServer());
      const res = await agent
        .post('/auth/register')
        .send(registration)
        .expect(201);
      const expired = app
        .get(JwtService)
        .sign({ sub: res.body.id }, { expiresIn: -60 });

      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Cookie', `access_token=${expired}`)
        .expect(401);
    });

    it('returns 401 when the user no longer exists', async () => {
      const agent = request.agent(app.getHttpServer());
      await agent.post('/auth/register').send(registration).expect(201);
      await resetDb(app);

      await agent.get('/auth/me').expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('clears the session cookie', async () => {
      const agent = request.agent(app.getHttpServer());
      await agent.post('/auth/register').send(registration).expect(201);

      const res = await agent.post('/auth/logout').expect(204);

      expect(sessionCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
      await agent.get('/auth/me').expect(401);
    });

    it('returns 401 without a session', async () => {
      await request(app.getHttpServer()).post('/auth/logout').expect(401);
    });
  });

  it('keeps GET /health public', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
  });
});
