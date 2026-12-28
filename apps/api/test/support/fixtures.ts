import { INestApplication } from '@nestjs/common';
import TestAgent from 'supertest/lib/agent.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';

export const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

export interface BoardDetailBody {
  id: string;
  title: string;
  lists: Array<{
    id: string;
    title: string;
    position: number;
    color: string;
    done: boolean;
    cards: Array<{
      id: string;
      title: string;
      position: number;
      assigneeIds: string[];
      checklist: Array<{ id: string; text: string; position: number }>;
    }>;
  }>;
}

/**
 * Creates a board (with its 3 default lists, in English: "To do",
 * "In progress", "Done") and returns its full detail.
 */
export async function createBoard(
  agent: TestAgent,
  title = 'Project',
): Promise<BoardDetailBody> {
  const created = await agent
    .post('/boards')
    .send({ title, locale: 'en' })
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

/**
 * Makes the user with this email an editor of the board, and returns their id.
 * Straight in the database, without an invitation.
 */
export async function shareBoard(
  app: INestApplication,
  boardId: string,
  email: string,
  joinedAt?: Date,
): Promise<string> {
  const prisma = app.get(PrismaService);
  const { id: userId } = await prisma.user.findUniqueOrThrow({
    where: { email },
  });
  await prisma.boardMember.create({ data: { boardId, userId, joinedAt } });
  return userId;
}
