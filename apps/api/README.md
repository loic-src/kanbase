# Kanbase API

The REST API of [Kanbase](../../README.md): accounts, boards and the people invited to them, lists, cards and checklists. NestJS 12, Prisma 7, PostgreSQL 17.

- **Live**: https://kanbase-production.up.railway.app
- **Interactive documentation (Swagger)**: [`/docs`](https://kanbase-production.up.railway.app/docs), and the raw OpenAPI document at `/docs-json`

How the API is designed (routes, rules, deployment) is explained in the [technical design](../../docs/TECHNICAL.md), and how it protects accounts and data in [SECURITY.md](../../docs/SECURITY.md).

## Getting started

From the repository root (requirements: Node.js 22+, Podman or Docker with Compose):

```sh
npm install                                # also builds packages/shared and generates the Prisma client
cp apps/api/.env.example apps/api/.env     # then replace JWT_SECRET
podman compose up -d db                    # local Postgres
npm run db:deploy -w @kanbase/api          # creates the tables
npm run start:dev -w @kanbase/api          # http://localhost:3000, reloaded on every change
```

To try it with curl, sign up, keep the session cookie (`-c`) and send it back (`-b`):

```sh
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse","firstName":"Ada","lastName":"Lovelace"}' \
  http://localhost:3000/auth/register

curl -b cookies.txt http://localhost:3000/boards
```

## Environment variables

Checked at startup: a missing or invalid value stops the API with a message that names it.

| Variable       | Required | Default                 | Purpose                                                                             |
| -------------- | -------- | ----------------------- | ----------------------------------------------------------------------------------- |
| `DATABASE_URL` | yes      |                         | `postgresql://` URL of the database                                                 |
| `JWT_SECRET`   | yes      |                         | signs the session tokens; at least 32 characters (`openssl rand -base64 48`)        |
| `NODE_ENV`     | no       | `development`           | `development`, `test` or `production`; in production the session cookie is `Secure` |
| `PORT`         | no       | `3000`                  | listening port (Railway provides it)                                                |
| `CORS_ORIGIN`  | no       | `http://localhost:3001` | the web app's address: the only origin allowed by CORS, and where links in emails lead                                 |
| `RESEND_API_KEY`, `EMAIL_FROM` | no |                 | key and sender of the emails, sent with [Resend](https://resend.com); both or neither. Unset: emails show in the console in development, and none can be sent in production |
| `RELAY_SECRET` | no       |                         | shared with the web app's relay, at least 32 characters, so the API can trust the visitor's IP it sends ([why](../../docs/SECURITY.md#knowing-the-visitors-ip)). Unset: no relayed IP is trusted |

### Emails in development

Signing up, changing one's email, forgetting one's password and inviting someone to a board send an email. Without a key, it is written in the API's console, with its link. To receive real ones, create a free Resend account and set `RESEND_API_KEY` and `EMAIL_FROM=Kanbase <onboarding@resend.dev>` in `.env`: without a domain of your own, Resend delivers only to the address of your Resend account, so sign up in Kanbase with that same address. With a domain, emails go to any address: do not sign up with made-up ones while a key is set, since bounced emails harm the domain's reputation.

## Database

The schema is in `prisma/schema.prisma`, the migrations in `prisma/migrations/`. The generated client goes to `src/generated/prisma` (ignored by Git).

| Command                   | Effect                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate`      | after a schema change: creates the migration, applies it to the dev database and regenerates the client (development only) |
| `npm run db:deploy`       | applies pending migrations, without creating any or resetting anything                                                     |
| `npm run prisma:generate` | regenerates the Prisma client                                                                                              |

The commands in this section and the next ones run in `apps/api`, or from the repository root with `-w @kanbase/api`.

## Tests

| Command            | What runs                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `npm test`         | unit tests (`*.spec.ts` in `src/` and `test/`): pure logic                                    |
| `npm run test:e2e` | end-to-end tests (`test/**/*.e2e-spec.ts`): HTTP requests to the full app and a real database |

End-to-end tests use their own database, `kanbase_test`, on the same Postgres server as the dev database. It is created and migrated before the suite if needed. As a safeguard, any database whose name does not end with `_test` is refused, since every test empties the tables. To target another server: `TEST_DATABASE_URL=postgresql://…/kanbase_test`.

## Other scripts

| Command                           | Effect                                              |
| --------------------------------- | --------------------------------------------------- |
| `npm run build`                   | generates the Prisma client and compiles to `dist/` |
| `npm run start:prod`              | runs the compiled build                             |
| `npm run start:debug`             | debug mode, with reload                             |
| `npm run lint`                    | oxlint, with type-aware rules                       |
| `npm run typecheck`               | `tsc --noEmit`                                      |
| `npm run format` / `format:check` | Prettier                                            |
| `npm run test:cov`                | unit test coverage                                  |
| `npm run test:watch`              | unit tests in watch mode                            |
| `npm run test:debug`              | unit tests with the Node inspector                  |

To build the Docker images (from the repository root):

```sh
docker build -f apps/api/Dockerfile .                    # the API only
docker build -f apps/api/Dockerfile --target migrate .   # applies the migrations, then exits
```

## Layout

```
src/
  main.ts            startup
  api-docs.ts        the Swagger document: presentation, session, groups of routes
  app.setup.ts       global setup: CORS, cookies, validation, proxy (shared with the tests)
  app.controller.ts  GET /health
  config/            environment variable validation
  dto/               GET /health response
  prisma/            PrismaService
  auth/              accounts, session, global guard, login rate limit, forgotten passwords, confirming emails
  mail/              sending emails (Resend, or the console)
  boards/            boards, their members, who may access them
  invitations/       inviting to a board, accepting, declining
  lists/ cards/ checklist/   one module per resource: controller, service, DTOs
  common/            shared validation decorators, position helper
prisma/              schema and migrations
test/                end-to-end tests and their helpers (test/support/)
```
