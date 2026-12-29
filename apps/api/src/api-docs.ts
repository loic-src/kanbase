import type { INestApplication } from '@nestjs/common';
import {
  DocumentBuilder,
  type OpenAPIObject,
  SwaggerModule,
} from '@nestjs/swagger';
import { SESSION_COOKIE } from './auth/auth.constants.js';

const DESCRIPTION = `The API of Kanbase, a simple kanban. It takes and returns JSON.

**Trying it out.** Run \`POST /auth/register\` or \`POST /auth/login\` on this page: the browser keeps the session cookie and sends it with the next requests. The "Authorize" button is of no use here, since a page cannot set that cookie itself. This is the real database: what you create is kept.

**Access.** A board has one owner, and editors who joined by invitation. Editors can do everything on it but delete it, invite people or remove someone else (\`403\`). To anyone else, the board and all it holds answer \`404\`, exactly like something that does not exist.

**Changing something.** In a \`PATCH\`, send only the fields to change. \`null\` clears a field, where it is allowed. An unknown field is refused (\`400\`).

**Order.** Lists, cards and checklist items are sorted by \`position\`, a number. To move one between two others, send the average of their positions. When two positions get too close, the API numbers them all again.`;

/** The OpenAPI document served at /docs, and checked by the e2e tests. */
export function apiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Kanbase API')
    .setDescription(DESCRIPTION)
    .setVersion('1.0')
    // Relative to the page: also right at /api/docs, behind the web app's relay.
    .addServer('./')
    .addCookieAuth(SESSION_COOKIE, {
      type: 'apiKey',
      in: 'cookie',
      description:
        'The session, set by POST /auth/register and POST /auth/login. Valid for 7 days.',
    })
    .addTag('General', 'Whether the API is running.')
    .addTag('Auth', 'Accounts, sessions, passwords and email addresses.')
    .addTag('Boards', 'The boards one owns or edits.')
    .addTag('Board members', 'Who is on a board.')
    .addTag('Board invitations', 'For the owner: inviting people to a board.')
    .addTag('Invitations', 'For the person invited: answering.')
    .addTag('Lists', 'The columns of a board.')
    .addTag('Cards', 'The cards of a list, and the tasks of the user.')
    .addTag('Checklist', 'The items to check on a card.')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  // Without a body, only an id can be wrong: ApiErrors() cannot tell.
  for (const { get, post, patch, delete: remove } of Object.values(
    document.paths,
  ))
    for (const operation of [get, post, patch, remove]) {
      const refused = operation?.responses['400'];
      if (!refused || '$ref' in refused || operation.requestBody) continue;
      refused.content!['application/json'].example = {
        statusCode: 400,
        message: 'Validation failed (uuid is expected)',
      };
    }
  return document;
}
