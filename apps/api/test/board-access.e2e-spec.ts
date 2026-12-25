import { INestApplication } from '@nestjs/common';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';
import {
  BoardDetailBody,
  createBoard,
  getBoard,
  shareBoard,
} from './support/fixtures.js';

/** Ada owns the board, Grace edits it. Strangers: see each resource's tests. */
describe('Board access (e2e)', () => {
  let app: INestApplication<App>;
  let ada: TestAgent;
  let grace: TestAgent;
  let board: BoardDetailBody;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
    ada = await signUp(app);
    grace = await signUp(app, 'grace@example.com');
    board = await createBoard(ada, 'Shared');
    await shareBoard(app, board.id, 'grace@example.com');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('boards', () => {
    it('an editor finds the board among theirs, with their role', async () => {
      const own = await createBoard(grace, 'Own');
      const unshared = await createBoard(ada, 'Unshared');

      const forGrace = await grace.get('/boards').expect(200);
      const forAda = await ada.get('/boards').expect(200);

      expect(forGrace.body).toMatchObject([
        { id: board.id, role: 'EDITOR' },
        { id: own.id, role: 'OWNER' },
      ]);
      expect(forAda.body).toMatchObject([
        { id: board.id, role: 'OWNER' },
        { id: unshared.id, role: 'OWNER' },
      ]);
    });

    it('an editor opens and changes the board', async () => {
      const opened = await grace.get(`/boards/${board.id}`).expect(200);
      const changed = await grace
        .patch(`/boards/${board.id}`)
        .send({ title: 'Ours' })
        .expect(200);

      expect(opened.body.role).toBe('EDITOR');
      expect(changed.body).toMatchObject({ title: 'Ours', role: 'EDITOR' });
      for (const { body } of [opened, changed])
        expect(body).not.toHaveProperty('userId');
      expect((await getBoard(ada, board.id)).title).toBe('Ours');
    });

    it('an editor cannot delete the board', async () => {
      await grace.delete(`/boards/${board.id}`).expect(403);

      await ada.get(`/boards/${board.id}`).expect(200);
    });

    it('a shared board leaves the color of my next board alone', async () => {
      const create = (agent: TestAgent, color?: string) =>
        agent.post('/boards').send({ title: 'x', color }).expect(201);
      await create(grace, 'ORANGE');
      const newer = await create(ada, 'BLUE');
      await shareBoard(app, newer.body.id, 'grace@example.com');

      const next = await create(grace);

      expect(next.body.color).toBe('VIOLET');
    });
  });
});
