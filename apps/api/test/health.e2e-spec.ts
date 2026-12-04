import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';

describe('GET /health (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 200 when the database responds, without authentication', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toEqual({
      status: 'ok',
      database: 'up',
      checkedAt: expect.any(String),
    });
  });

  it('answers 503 when the database query fails', async () => {
    vi.spyOn(app.get(PrismaService), '$queryRaw').mockRejectedValueOnce(
      new Error('connection refused'),
    );

    const res = await request(app.getHttpServer()).get('/health').expect(503);

    expect(res.body).toEqual({
      status: 'error',
      database: 'down',
      checkedAt: expect.any(String),
    });
  });

  it('answers 503 when the database does not answer in time', async () => {
    vi.spyOn(app.get(PrismaService), '$queryRaw').mockReturnValueOnce(
      new Promise(() => {}) as never,
    );

    const started = Date.now();
    const res = await request(app.getHttpServer()).get('/health').expect(503);

    expect(res.body.database).toBe('down');
    // Bounded by the health check timeout, not by the hanging query.
    expect(Date.now() - started).toBeLessThan(5000);
  }, 10_000);
});
