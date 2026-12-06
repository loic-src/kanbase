import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import TestAgent from 'supertest/lib/agent.js';
import { App } from 'supertest/types.js';

/** Registers a user and returns an agent that sends its session cookie. */
export async function signUp(
  app: INestApplication<App>,
  email = 'ada@example.com',
): Promise<TestAgent> {
  const agent = request.agent(app.getHttpServer());
  await agent
    .post('/auth/register')
    .send({
      email,
      password: 'correct-horse',
      firstName: 'Ada',
      lastName: 'Lovelace',
    })
    .expect(201);
  return agent;
}
