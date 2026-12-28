import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { PrismaService } from '../src/prisma/prisma.service.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

describe('Boards (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
  });

  afterAll(async () => {
    await app.close();
  });

  async function createBoard(agent: TestAgent, title = 'Project') {
    const res = await agent.post('/boards').send({ title }).expect(201);
    return res.body as {
      id: string;
      title: string;
      description: string | null;
      createdAt: string;
    };
  }

  it('requires authentication', async () => {
    await request(app.getHttpServer()).get('/boards').expect(401);
    await request(app.getHttpServer())
      .post('/boards')
      .send({ title: 'x' })
      .expect(401);
  });

  describe('POST /boards', () => {
    it('creates a board and returns it', async () => {
      const res = await ada
        .post('/boards')
        .send({ title: 'Freelance' })
        .expect(201);

      expect(res.body).toEqual({
        id: expect.any(String),
        title: 'Freelance',
        description: null,
        color: 'TURQUOISE',
        createdAt: expect.any(String),
        role: 'OWNER',
        members: [
          {
            id: expect.any(String),
            firstName: 'Ada',
            lastName: 'Lovelace',
            email: 'ada@example.com',
            role: 'OWNER',
          },
        ],
      });
    });

    it('creates a board with a description, trimmed', async () => {
      const res = await ada
        .post('/boards')
        .send({ title: 'Freelance', description: '  The clients of 2026.  ' })
        .expect(201);

      expect(res.body.description).toBe('The clients of 2026.');
    });

    it('creates the default lists in English without a locale', async () => {
      const board = await createBoard(ada);

      const res = await ada.get(`/boards/${board.id}`).expect(200);

      expect(res.body.lists.map((l: { title: string }) => l.title)).toEqual([
        'To do',
        'In progress',
        'Done',
      ]);
    });

    it.each([
      ['English', 'en', ['To do', 'In progress', 'Done']],
      ['French', 'fr', ['À faire', 'En cours', 'Terminé']],
    ])(
      'creates the default lists in %s when asked',
      async (_label, locale, expected) => {
        const created = await ada
          .post('/boards')
          .send({ title: 'Personal', locale })
          .expect(201);

        const res = await ada.get(`/boards/${created.body.id}`).expect(200);

        expect(res.body.lists.map((l: { title: string }) => l.title)).toEqual(
          expected,
        );
        // Only the last one says its cards are finished.
        expect(res.body.lists.map((l: { done: boolean }) => l.done)).toEqual([
          false,
          false,
          true,
        ]);
      },
    );

    it('trims the title', async () => {
      const board = await createBoard(ada, '  Personal  ');
      expect(board.title).toBe('Personal');
    });

    it.each([
      ['a missing title', {}],
      ['an empty title', { title: '   ' }],
      ['a title over 100 characters', { title: 'x'.repeat(101) }],
      ['a non-string title', { title: 42 }],
      [
        'a description over 280 characters',
        { title: 'x', description: 'x'.repeat(281) },
      ],
      ['a non-string description', { title: 'x', description: 42 }],
      [
        'a description the database refuses',
        { title: 'x', description: 'a\u0000b' },
      ],
      ['an icon (boards have none)', { title: 'x', icon: 'board' }],
      ['an unknown locale', { title: 'x', locale: 'de' }],
      ['a null locale', { title: 'x', locale: null }],
    ])('returns 400 for %s', async (_label, body) => {
      await ada.post('/boards').send(body).expect(400);
    });
  });

  describe('GET /boards', () => {
    it('lists only my boards, oldest first', async () => {
      await createBoard(ada, 'First');
      await createBoard(ada, 'Second');
      const grace = await signUp(app, 'grace@example.com');
      await createBoard(grace, "Grace's board");

      const res = await ada.get('/boards').expect(200);

      expect(res.body.map((b: { title: string }) => b.title)).toEqual([
        'First',
        'Second',
      ]);
    });

    it('includes the description of each board', async () => {
      await ada
        .post('/boards')
        .send({ title: 'Freelance', description: 'The clients.' })
        .expect(201);

      const res = await ada.get('/boards').expect(200);

      expect(res.body[0]).toEqual({
        id: expect.any(String),
        title: 'Freelance',
        description: 'The clients.',
        color: 'TURQUOISE',
        createdAt: expect.any(String),
        role: 'OWNER',
        members: [
          {
            id: expect.any(String),
            firstName: 'Ada',
            lastName: 'Lovelace',
            email: 'ada@example.com',
            role: 'OWNER',
          },
        ],
      });
    });
  });

  describe('GET /boards/:id', () => {
    it('returns the board with lists and cards ordered by position', async () => {
      const board = await createBoard(ada);

      const res = await ada.get(`/boards/${board.id}`).expect(200);

      expect(res.body).toMatchObject({
        id: board.id,
        title: 'Project',
        description: null,
        createdAt: board.createdAt,
      });
      expect(res.body).not.toHaveProperty('userId');
      expect(res.body).not.toHaveProperty('icon');
      expect(res.body.lists).toHaveLength(3);
      for (const list of res.body.lists) {
        expect(list).toEqual({
          id: expect.any(String),
          boardId: board.id,
          title: expect.any(String),
          position: expect.any(Number),
          color: expect.any(String),
          done: expect.any(Boolean),
          cards: [],
        });
      }
    });

    it("returns 404 for another user's board", async () => {
      const grace = await signUp(app, 'grace@example.com');
      const board = await createBoard(grace);

      await ada.get(`/boards/${board.id}`).expect(404);
    });

    it('returns 404 for an unknown id', async () => {
      await ada.get(`/boards/${UNKNOWN_ID}`).expect(404);
    });

    it('returns 400 for an id that is not a UUID', async () => {
      await ada.get('/boards/not-a-uuid').expect(400);
    });
  });

  describe('PATCH /boards/:id', () => {
    it('renames the board', async () => {
      const board = await createBoard(ada);

      const res = await ada
        .patch(`/boards/${board.id}`)
        .send({ title: 'Renamed' })
        .expect(200);

      expect(res.body).toEqual({ ...board, title: 'Renamed' });
    });

    it('sets the description, then clears it with null', async () => {
      const board = await createBoard(ada);

      const set = await ada
        .patch(`/boards/${board.id}`)
        .send({ description: 'Showcase site for the studio.' })
        .expect(200);
      expect(set.body).toEqual({
        ...board,
        description: 'Showcase site for the studio.',
      });

      const cleared = await ada
        .patch(`/boards/${board.id}`)
        .send({ description: null })
        .expect(200);
      expect(cleared.body.description).toBeNull();
    });

    it('returns 400 for an icon and leaves the board unchanged', async () => {
      const board = await createBoard(ada);
      await ada
        .patch(`/boards/${board.id}`)
        .send({ icon: 'board' })
        .expect(400);

      const res = await ada.get('/boards').expect(200);
      expect(res.body).toEqual([board]);
    });

    it('stores a blank description as null', async () => {
      const board = await createBoard(ada);
      await ada
        .patch(`/boards/${board.id}`)
        .send({ description: 'Text' })
        .expect(200);

      const res = await ada
        .patch(`/boards/${board.id}`)
        .send({ description: '   ' })
        .expect(200);

      expect(res.body.description).toBeNull();
    });

    it('returns 400 for a description over 280 characters', async () => {
      const board = await createBoard(ada);
      await ada
        .patch(`/boards/${board.id}`)
        .send({ description: 'x'.repeat(281) })
        .expect(400);
    });

    it("returns 404 for another user's board and leaves it unchanged", async () => {
      const grace = await signUp(app, 'grace@example.com');
      const board = await createBoard(grace, 'Untouchable');

      await ada
        .patch(`/boards/${board.id}`)
        .send({ title: 'Hacked' })
        .expect(404);

      const res = await grace.get(`/boards/${board.id}`).expect(200);
      expect(res.body.title).toBe('Untouchable');
    });

    it('returns 400 for an empty title', async () => {
      const board = await createBoard(ada);
      await ada.patch(`/boards/${board.id}`).send({ title: '' }).expect(400);
    });

    it('returns 400 for a null title', async () => {
      const board = await createBoard(ada);
      await ada.patch(`/boards/${board.id}`).send({ title: null }).expect(400);
    });

    it('refuses a locale: it only names the lists at creation', async () => {
      const board = await createBoard(ada);
      await ada
        .patch(`/boards/${board.id}`)
        .send({ title: 'Renamed', locale: 'en' })
        .expect(400);

      const res = await ada.get(`/boards/${board.id}`).expect(200);
      expect(res.body.title).toBe('Project');
    });
  });

  describe('color', () => {
    const create = (agent: TestAgent, body: object) =>
      agent
        .post('/boards')
        .send({ title: 'Project', ...body })
        .expect(201)
        .then((res) => res.body as { id: string; color: string });

    it('creates a board in the chosen color, returned everywhere', async () => {
      const board = await create(ada, { color: 'BLUE' });

      expect(board.color).toBe('BLUE');
      const list = await ada.get('/boards').expect(200);
      expect(list.body[0].color).toBe('BLUE');
      const detail = await ada.get(`/boards/${board.id}`).expect(200);
      expect(detail.body.color).toBe('BLUE');
    });

    it("gives a user's first board turquoise", async () => {
      expect((await create(ada, {})).color).toBe('TURQUOISE');
    });

    it('gives a new board the color after the newest board', async () => {
      await create(ada, { color: 'BLUE' });
      expect((await create(ada, {})).color).toBe('GREEN');
      await create(ada, { color: 'GRAY' });
      expect((await create(ada, {})).color).toBe('TURQUOISE');
    });

    it('breaks a tie of creation dates by id', async () => {
      const { id: userId } = await app
        .get(PrismaService)
        .user.findFirstOrThrow();
      const createdAt = new Date('2026-12-01T10:00:00.000Z');
      const ids = [
        '00000000-0000-4000-8000-000000000001',
        'ffffffff-ffff-4fff-8fff-ffffffffffff',
      ];
      // The lower id is written first, so the table holds it first.
      for (const [index, id] of ids.entries()) {
        await app.get(PrismaService).board.create({
          data: {
            id,
            userId,
            title: id,
            createdAt,
            color: index === 0 ? 'PINK' : 'BLUE',
          },
        });
      }

      // The newest is the higher id (blue): next is green.
      expect((await create(ada, {})).color).toBe('GREEN');
    });

    it("ignores another user's boards", async () => {
      await create(ada, { color: 'BLUE' });
      const grace = await signUp(app, 'grace@example.com');
      await create(grace, { color: 'ORANGE' });

      expect((await create(ada, {})).color).toBe('GREEN');
      // Ada's newest is now green (next: pink): Grace's own gives violet.
      expect((await create(grace, {})).color).toBe('VIOLET');
    });

    it('colors the default lists turquoise, red, orange', async () => {
      const board = await create(ada, { color: 'PINK' });
      const detail = await ada.get(`/boards/${board.id}`).expect(200);

      expect(detail.body.lists.map((l: { color: string }) => l.color)).toEqual([
        'TURQUOISE',
        'RED',
        'ORANGE',
      ]);
    });

    it('changes the color', async () => {
      const board = await create(ada, {});
      const res = await ada
        .patch(`/boards/${board.id}`)
        .send({ color: 'PINK' })
        .expect(200);

      expect(res.body.color).toBe('PINK');
    });

    it('returns 400 for a null or unknown color', async () => {
      const board = await create(ada, {});
      for (const color of [null, 'blue', 'BLACK']) {
        await ada.post('/boards').send({ title: 'X', color }).expect(400);
        await ada.patch(`/boards/${board.id}`).send({ color }).expect(400);
      }
      const detail = await ada.get(`/boards/${board.id}`).expect(200);
      expect(detail.body.color).toBe('TURQUOISE');
    });
  });

  describe('DELETE /boards/:id', () => {
    it('deletes the board', async () => {
      const board = await createBoard(ada);

      await ada.delete(`/boards/${board.id}`).expect(204);

      await ada.get(`/boards/${board.id}`).expect(404);
    });

    it("returns 404 for another user's board and keeps it", async () => {
      const grace = await signUp(app, 'grace@example.com');
      const board = await createBoard(grace);

      await ada.delete(`/boards/${board.id}`).expect(404);

      await grace.get(`/boards/${board.id}`).expect(200);
    });
  });
});
