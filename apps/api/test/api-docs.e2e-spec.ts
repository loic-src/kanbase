import { INestApplication } from '@nestjs/common';
import type { OpenAPIObject } from '@nestjs/swagger';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { apiDocument } from '../src/api-docs.js';
import { createTestApp } from './support/app.js';
import { signUp } from './support/auth.js';
import { resetDb } from './support/db.js';

type Method = 'get' | 'post' | 'patch' | 'delete';

describe('API documentation (e2e)', () => {
  let app: INestApplication<App>;
  let document: OpenAPIObject;

  beforeAll(async () => {
    app = await createTestApp();
    document = apiDocument(app);
  });

  afterAll(() => app.close());

  const routes = () =>
    Object.entries(document.paths).flatMap(([path, item]) =>
      (['get', 'post', 'patch', 'delete'] as Method[]).flatMap((method) => {
        const operation = item[method];
        return operation
          ? [{ name: `${method} ${path}`, method, path, operation }]
          : [];
      }),
    );

  it('explains every route, its parameters and its answers', () => {
    const missing = routes().flatMap(({ name, operation }) => [
      ...(operation.summary ? [] : [`${name}: summary`]),
      ...(operation.parameters ?? []).flatMap((parameter) =>
        '$ref' in parameter || parameter.description
          ? []
          : [`${name}: ${parameter.name}`],
      ),
      ...Object.entries(operation.responses).flatMap(([status, response]) => {
        if (!response || '$ref' in response) return [];
        const empty = status === '204' || status === '202';
        return response.description && (empty || response.content)
          ? []
          : [`${name}: ${status}`];
      }),
    ]);
    expect(missing).toEqual([]);
  });

  it('explains every field', () => {
    const missing = Object.entries(document.components?.schemas ?? {}).flatMap(
      ([schema, definition]) =>
        '$ref' in definition
          ? []
          : Object.entries(definition.properties ?? {})
              .filter(([, field]) => !('$ref' in field) && !field.description)
              .map(([field]) => `${schema}.${field}`),
    );
    expect(missing).toEqual([]);
  });

  // What Swagger makes of `string | null` unless told its type.
  it('never shows a text as an object', () => {
    const { UpdateBoardDto, UpdateCardDto } = document.components!.schemas!;
    expect(UpdateBoardDto).toHaveProperty(
      'properties.description.type',
      'string',
    );
    expect(UpdateCardDto).toHaveProperty('properties.dueDate.type', 'string');
  });

  it('shows the fields of a change as optional', () => {
    const required = ['Board', 'List', 'Card', 'ChecklistItem'].map((name) => {
      const schema = document.components?.schemas?.[`Update${name}Dto`];
      return schema && 'required' in schema ? schema.required : undefined;
    });
    expect(required).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('gives as example of a 400 what the API answers', async () => {
    await resetDb(app);
    const agent = await signUp(app);
    const wrong: string[] = [];
    for (const { name, method, path, operation } of routes()) {
      const documented = operation.responses['400'];
      if (!documented || '$ref' in documented) continue;
      const example = documented.content?.['application/json']?.example as {
        message: string | string[];
      };
      // A wrong id where there is one, else a field that does not exist.
      const byId = !operation.requestBody;
      const id = byId ? 'x' : '00000000-0000-4000-8000-000000000000';
      const { body } = await agent[method](path.replace(/\{\w+\}/g, id)).send(
        byId ? undefined : { example: true },
      );
      const same = byId
        ? body.message === example.message
        : body.message.includes(example.message[0]);
      if (!same) wrong.push(`${name}: ${body.message}`);
    }
    expect(wrong).toEqual([]);
  });

  it('says which routes need a session', async () => {
    const id = '00000000-0000-4000-8000-000000000000';
    const wrong: string[] = [];
    for (const { name, method, path, operation } of routes()) {
      const { status } = await request(app.getHttpServer())[method](
        path.replace(/\{\w+\}/g, id),
      );
      const documented = Boolean(
        operation.security?.length && operation.responses['401'],
      );
      if (documented !== (status === 401)) wrong.push(name);
    }
    expect(wrong).toEqual([]);
    expect(document.components?.securitySchemes).toHaveProperty('cookie');
  });
});
