import TestAgent from 'supertest/lib/agent.js';

export const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

export interface BoardDetailBody {
  id: string;
  title: string;
  lists: Array<{
    id: string;
    title: string;
    position: number;
    color: string;
    cards: Array<{
      id: string;
      title: string;
      position: number;
      checklist: Array<{ id: string; text: string; position: number }>;
    }>;
  }>;
}

/**
 * Creates a board (with its 3 default lists, in French: « À faire »,
 * « En cours », « Terminé ») and returns its full detail.
 */
export async function createBoard(
  agent: TestAgent,
  title = 'Projet',
): Promise<BoardDetailBody> {
  const created = await agent
    .post('/boards')
    .send({ title, locale: 'fr' })
    .expect(201);
  const res = await agent.get(`/boards/${created.body.id}`).expect(200);
  return res.body as BoardDetailBody;
}

export async function getBoard(
  agent: TestAgent,
  id: string,
): Promise<BoardDetailBody> {
  const res = await agent.get(`/boards/${id}`).expect(200);
  return res.body as BoardDetailBody;
}
