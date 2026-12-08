import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

const EMAIL = 'ada@example.com';
const PASSWORD = 'correct-horse';
const LIMIT = 5;

describe('Login rate limit (e2e)', () => {
  let app: INestApplication<App>;

  // A fresh app per test: attempt counters live in the app's memory.
  beforeEach(async () => {
    app = await createTestApp();
    await resetDb(app);
    await signUp(app, EMAIL);
  });

  afterEach(async () => {
    await app.close();
  });

  function login(email: string, password: string, ip = '203.0.113.1') {
    return request(app.getHttpServer())
      .post('/auth/login')
      .set('X-Forwarded-For', ip)
      .send({ email, password });
  }

  async function failLogins(count: number, email = EMAIL, ip?: string) {
    for (let i = 0; i < count; i++) {
      await login(email, 'wrong-password', ip).expect(401);
    }
  }

  it(`allows ${LIMIT} attempts, then answers 429 with Retry-After`, async () => {
    await failLogins(LIMIT);

    const res = await login(EMAIL, 'wrong-password').expect(429);

    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
  });

  it('blocks even the right password once the limit is reached', async () => {
    await failLogins(LIMIT);

    await login(EMAIL, PASSWORD).expect(429);
  });

  it('counts the same email whatever its case or surrounding spaces', async () => {
    await failLogins(LIMIT, '  ADA@Example.com ');

    await login(EMAIL, PASSWORD).expect(429);
  });

  it('does not block another email from the same IP', async () => {
    await signUp(app, 'grace@example.com');
    await failLogins(LIMIT);

    await login('grace@example.com', PASSWORD).expect(200);
  });

  it('does not block the same email from another IP', async () => {
    await failLogins(LIMIT, EMAIL, '203.0.113.1');

    await login(EMAIL, PASSWORD, '198.51.100.7').expect(200);
  });

  it('does not limit registration', async () => {
    for (let i = 0; i < LIMIT + 1; i++) {
      await request(app.getHttpServer())
        .post('/auth/register')
        .send({
          email: EMAIL,
          password: PASSWORD,
          firstName: 'Ada',
          lastName: 'Lovelace',
        })
        .expect(409);
    }
  });
});
