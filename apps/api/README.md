# Kanbase API

The REST API of [Kanbase](../../README.md): accounts, boards, lists, cards and checklists. NestJS 12, Prisma 7, PostgreSQL.

- **Live**: https://kanbase-production.up.railway.app
- **Interactive documentation (Swagger)**: [`/docs`](https://kanbase-production.up.railway.app/docs), and the raw OpenAPI document at `/docs-json`

## Getting started

From the repository root (requirements: Node.js 22+, Podman or Docker with Compose):

```sh
npm install                                # also builds packages/shared and generates the Prisma client
cp apps/api/.env.example apps/api/.env     # then replace JWT_SECRET
podman compose up -d db                    # local Postgres
npm run db:deploy -w @kanbase/api          # creates the tables
npm run start:dev -w @kanbase/api          # http://localhost:3000, reloaded on every change
```

## Environment variables

Validated at startup (`src/config/env.ts`): a missing or invalid value stops the API with a message that names it.

| Variable       | Required | Default                 | Purpose                                                                             |
| -------------- | -------- | ----------------------- | ----------------------------------------------------------------------------------- |
| `DATABASE_URL` | yes      |                         | `postgresql://` URL of the database                                                 |
| `JWT_SECRET`   | yes      |                         | signs the session tokens; at least 32 characters (`openssl rand -base64 48`)        |
| `NODE_ENV`     | no       | `development`           | `development`, `test` or `production`; in production the session cookie is `Secure` |
| `PORT`         | no       | `3000`                  | listening port (Railway provides it)                                                |
| `CORS_ORIGIN`  | no       | `http://localhost:3001` | the only origin allowed by CORS, with credentials                                   |
| `RELAY_SECRET` | no       |                         | shared with the web app's `/api` relay, at least 32 characters; see the login rate limit below. Unset: no relayed IP is trusted |

## Authentication

The session is a JWT valid for 7 days, stored in an `access_token` cookie (`HttpOnly`, `SameSite=Lax`, `Secure` in production). The browser sends it on its own: a client has nothing to store or add to its requests.

Every route requires this cookie, except those marked "public" below. Without a valid cookie, the API answers `401`.

With curl, `-c` saves the cookie and `-b` sends it back:

```sh
curl -c cookies.txt -H 'Content-Type: application/json' \
  -d '{"email":"ada@example.com","password":"correct-horse","firstName":"Ada","lastName":"Lovelace"}' \
  http://localhost:3000/auth/register

curl -b cookies.txt http://localhost:3000/boards
```

## Routes

| Method   | Route                      | Access          | Purpose                                                                            |
| -------- | -------------------------- | --------------- | ---------------------------------------------------------------------------------- |
| `GET`    | `/health`                  | public          | API and database status: `200` if the database answers within 2 s, `503` otherwise |
| `POST`   | `/auth/register`           | public          | creates an account and opens a session                                             |
| `POST`   | `/auth/login`              | public, limited | opens a session                                                                    |
| `POST`   | `/auth/logout`             | signed in       | closes the session                                                                 |
| `GET`    | `/auth/me`                 | signed in       | current user                                                                       |
| `GET`    | `/boards`                  | signed in       | my boards, oldest first                                                            |
| `POST`   | `/boards`                  | signed in       | creates a board, with three default lists in the requested language                |
| `GET`    | `/boards/:id`              | owner           | the whole board: lists, cards and checklists, sorted by position (then id)         |
| `PATCH`  | `/boards/:id`              | owner           | renames the board, changes its description or its colour                           |
| `DELETE` | `/boards/:id`              | owner           | deletes the board and everything in it                                             |
| `POST`   | `/lists`                   | owner           | creates a list in a board                                                          |
| `PATCH`  | `/lists/:id`               | owner           | renames the list, moves it (`position`) or changes its colour                      |
| `DELETE` | `/lists/:id`               | owner           | deletes the list and its cards                                                     |
| `POST`   | `/cards`                   | owner           | creates a card in a list                                                           |
| `PATCH`  | `/cards/:id`               | owner           | edits the card, moves it (`listId`, `position`) or archives it (`archived`)        |
| `DELETE` | `/cards/:id`               | owner           | deletes the card                                                                   |
| `POST`   | `/cards/:cardId/checklist` | owner           | adds a checklist item                                                              |
| `PATCH`  | `/checklist/:id`           | owner           | checks, renames or moves the item                                                  |
| `DELETE` | `/checklist/:id`           | owner           | deletes the item                                                                   |

Request and response bodies, with examples, are in the Swagger documentation.

## Business rules

- **Ownership**: a resource that belongs to another user answers `404`, exactly like one that does not exist. The API never reveals that other users' data exists.
- **Validation**: every request body is validated. An unknown field, an invalid value or an `:id` that is not a UUID answers `400`. Text is trimmed, then capped: board and list titles at 100 characters, card titles at 200, board descriptions at 280, checklist items at 500.
- **Ordering**: lists, cards and checklist items are sorted by a decimal `position` field. Without a `position`, an item is added at the end. To put an item between two others, the client sends the average of their positions: nothing else gets renumbered.
- **Boards**: `description` is optional plain text (no Markdown). It is trimmed; a blank one or `null` clears it. Boards have no icon: an `icon` property answers `400`, like any unknown property. `POST /boards` takes an optional `locale` (`fr` or `en`, `en` when omitted) that names the three default lists: « À faire », « En cours », « Terminé » or "To do", "In progress", "Done". The names are fixed at creation (`PATCH` refuses `locale`) and are then ordinary lists.
- **Colours**: every board and list has a `color` from a palette of 8, in this order: `TURQUOISE`, `RED`, `ORANGE`, `VIOLET`, `BLUE`, `GREEN`, `PINK`, `GRAY` (`COLORS` in `@kanbase/shared`). `POST` and `PATCH` take it as an option; `null` or another value answers `400`. Without one, a new board gets the colour after the user's newest board's, and a new list the colour after the last list's on its board (by position); after `GRAY` comes `TURQUOISE`, which is also the first colour. A new board's three lists are turquoise, red, orange. The colour stays with a list when it moves.
- **Cards**: a `PATCH` with another `listId` moves the card to that list (in any of my boards), at the bottom if no `position` is given. `description`, `priority` and `dueDate` are cleared with `null`. Priority: `LOW`, `MEDIUM` or `HIGH`, optional (a new card has none). A card's `description` is a rich text: the document of the front end's editor (Tiptap JSON), stored as is (`jsonb`). `richTextProblem()` (`packages/shared/src/rich-text.ts`, shared so the front end's tests check its editor against it) checks it against what the editor writes: the nodes `paragraph`, `heading` (level 1 to 6), `bulletList`, `orderedList`, `listItem`, `blockquote`, `codeBlock`, `horizontalRule`, `hardBreak` and `text`, the marks `bold`, `italic`, `strike`, `code` and `link` (`http`, `https` or `mailto` only; `target`, `rel`, `class` and `title` as Tiptap writes them), no other key, at most 10,000 characters of text and 100,000 of JSON, never without text (`null` clears it). Anything else answers `400`. The Markdown descriptions of before were turned into paragraphs of plain text by the migration `card_description_doc`, again by `card_description_refill` for those the API of before wrote during that deploy, and `drop_card_description` dropped their column.
- **Accounts**: sign-up asks for `firstName` and `lastName` (trimmed, 50 characters max each; empty for accounts created before they were asked); login takes only the email and password. Email normalized (trimmed, lowercase) and unique (`409` otherwise); password of 8 to 128 characters, hashed with argon2id. A failed login answers the same `401`, in the same time, whether the email exists or not.
- **Login rate limit**: only failed sign-ins count (a wrong email or password, `401`; not a malformed request, `400`). The fifth within 15 minutes for a given IP address and email pair blocks that pair for 15 minutes: `429` with a `Retry-After` header in seconds, even with the right password. A successful sign-in starts the count over, so signing in and out often never blocks anyone (`src/auth/login-attempts.ts`, counters in memory, per API instance). The IP is the client's as Railway's edge reports it (`trust proxy` = 1, never more: a client could forge anything further in `X-Forwarded-For`). Behind the web app's relay (Vercel), every call comes from Vercel's servers: the relay sends the client's IP in `X-Kanbase-Client-Ip` with `RELAY_SECRET` in `X-Kanbase-Relay`, and only then does the API count that IP (`src/common/relayed-client-ip.middleware.ts`; constant-time comparison; both headers are removed before any handler).

## Database

Prisma 7 with the `pg` adapter. The schema lives in `prisma/schema.prisma`, the migrations in `prisma/migrations/`, the config in `prisma.config.ts`. The generated client goes to `src/generated/prisma` (ignored by Git).

| Command                   | Effect                                                                                                                     |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm run db:migrate`      | after a schema change: creates the migration, applies it to the dev database and regenerates the client (development only) |
| `npm run db:deploy`       | applies pending migrations, without creating any or resetting anything                                                     |
| `npm run prisma:generate` | regenerates the Prisma client                                                                                              |

The commands in this section and the next ones run in `apps/api`, or from the repository root with `-w @kanbase/api`.

## Tests

| Command            | What runs                                                                                     |
| ------------------ | --------------------------------------------------------------------------------------------- |
| `npm test`         | unit tests (`src/**/*.spec.ts`): pure logic                                                   |
| `npm run test:e2e` | end-to-end tests (`test/**/*.e2e-spec.ts`): HTTP requests to the full app and a real database |

End-to-end tests use their own database, `kanbase_test`, on the same Postgres server as the dev database. Before the suite, `test/support/global-setup.ts` creates it if needed and applies the migrations. As a safeguard, it refuses any database whose name does not end with `_test`, since every test empties the tables. To target another server: `TEST_DATABASE_URL=postgresql://…/kanbase_test`.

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

## Layout

```
src/
  main.ts            startup, Swagger
  app.setup.ts       global setup: CORS, cookies, validation, proxy (shared with the tests)
  app.controller.ts  GET /health
  config/            environment variable validation
  dto/               GET /health response
  prisma/            PrismaService
  auth/              accounts, session, global guard, login rate limit
  boards/ lists/ cards/ checklist/   one module per resource: controller, service, DTOs
  common/            shared validation decorators, position helper
prisma/              schema and migrations
test/                end-to-end tests and their helpers (test/support/)
```

## Docker images

The `Dockerfile` builds from the repository root, so that it includes `packages/shared`. It produces two images:

```sh
docker build -f apps/api/Dockerfile .                    # the API only (about 340 MB)
docker build -f apps/api/Dockerfile --target migrate .   # applies the migrations, then exits
```

The API image contains neither the Prisma CLI nor the migrations. Locally, `compose.yaml` runs the `migrate` image before starting the API; in production, the CI applies the migrations (see below).

## Deployment

The API runs on Railway, with a Railway Postgres database. The diagrams of the [architecture](../../README.md#architecture) and of the [CI/CD pipeline](../../README.md#quality-and-deployment) are in the main README. On every merge into `main`, the GitHub Actions CI applies the migrations to the production database (`Migrate production database` job), then Railway, which waits for a green CI, builds and deploys the image. Its healthcheck calls `/health`: a version that cannot reach the database is not put online.
