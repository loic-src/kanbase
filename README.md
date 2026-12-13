<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg">
    <img src=".github/assets/lockup-light.svg" width="172" height="48" alt="Kanbase">
  </picture>
</h1>

<p align="center">A personal kanban, deliberately simple, to organize side projects and freelance work.</p>

Kanbase keeps the essentials of Trello for a single user: boards, lists, and cards you move around with drag and drop, each card with a checklist, a due date and, when it matters, a priority.

**Project status**: both apps are done, tested and deployed: the API on Railway ([live documentation](https://kanbase-production.up.railway.app/docs)), the Next.js front end on Vercel. The front end has sign-up and sign-in; a sidebar to go from board to board (search, account menu; a menu on a phone); « My boards » (create, edit, delete, search, sort); the board page (lists and cards with a filter; adding cards and lists; renaming, moving, collapsing and deleting lists; drag and drop of cards and lists); the card modal (title, priority, due date, moving to another list or board, archiving, deleting, a description written as rich text, and a checklist); each board's archives (search, open, restore, delete); error handling (changes shown at once and put back if they fail, an offline notice, 404 and error pages); and a landing page. Changing or resetting a password comes next.

## Features

- User account (email and password), cookie-based session
- Boards, each created with three lists in the user's language: to do, in progress, done
- Reorderable lists and cards; cards move from one list to another
- On each card: a description in rich text (stored as the editor's document), optional priority (low, medium, high), due date, checklist, archiving
- Each user only sees their own boards
- In French and English: the browser's language at first, then the one chosen in the account menu, switched at once

## Stack

| Part      | Technologies                                                                              |
| --------- | ----------------------------------------------------------------------------------------- |
| API       | NestJS 12, TypeScript, Prisma 7, PostgreSQL 17                                            |
| Front end | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui (Radix), TanStack Query, dnd-kit |
| Tests     | Vitest, Supertest (API), Testing Library (web), Playwright (web, against the real API)    |
| Tooling   | npm workspaces, oxlint, Prettier, Podman or Docker Compose                                |
| CI/CD     | GitHub Actions, CodeQL, Trivy, Railway (API and database), Vercel (front end)             |

## Architecture

<p align="center">
  <img src=".github/assets/diagrams/architecture.svg" width="880" alt="Architecture: the browser talks only to the Next.js front end (Vercel), which relays /api/* with the client IP and a shared relay secret to the NestJS API on Railway, backed by PostgreSQL 17 through Prisma 7. packages/shared holds the types used by both apps.">
</p>

The browser only talks to the front end, which relays `/api/*` to the API: the session cookie stays first-party. The API owns the data and only ever returns the signed-in user's boards. `packages/shared` holds the types both apps use.

## Repository layout

```
apps/
  api/              NestJS REST API → see apps/api/README.md
  web/              Next.js front end → see apps/web/README.md
packages/
  shared/           types shared by the front end and the API
.github/assets/     logo (logo-*.svg, lockup-*.svg) and the README diagrams (diagrams/)
compose.yaml        Postgres, migrations and API in containers
.github/workflows/  CI
CLAUDE.md           project conventions and decisions
```

## Running locally

Requirements: Node.js 22 or later, and Podman or Docker with Compose.

```sh
git clone https://github.com/loicnhz/kanbase.git
cd kanbase
npm install                                # installs everything, builds packages/shared, generates the Prisma client
cp apps/api/.env.example apps/api/.env     # then replace JWT_SECRET (openssl rand -base64 48)
podman compose up -d db                    # Postgres on port 5432 (or docker compose)
npm run db:deploy -w @kanbase/api          # creates the tables
npm run start:dev -w @kanbase/api          # API on http://localhost:3000
npm run dev -w @kanbase/web                # front end on http://localhost:3001 (in another terminal)
```

The interactive API documentation is then at http://localhost:3000/docs, and `GET /health` should answer `"database":"up"`.

To run everything in containers, as in production (Postgres, migrations, then the API):

```sh
podman compose up -d --build
```

## Commands

Run from the repository root:

| Command             | Effect                                                        |
| ------------------- | ------------------------------------------------------------- |
| `npm run build`     | builds every workspace                                        |
| `npm run lint`      | oxlint on every workspace                                     |
| `npm run typecheck` | `tsc --noEmit` on every workspace (web: after `next typegen`) |
| `npm test`          | unit tests of the API and the front end                       |
| `npm run test:e2e`  | API end-to-end tests, on a real Postgres database             |

The other commands (database, Playwright tests, debug mode) are in [apps/api/README.md](apps/api/README.md) and [apps/web/README.md](apps/web/README.md).

## Quality and deployment

<p align="center">
  <img src=".github/assets/diagrams/ci-cd.svg" width="880" alt="CI/CD: a pull request runs seven checks in parallel (quality, unit tests, API e2e tests with a schema check, web e2e tests, build with a Trivy image scan, dependency audit, CodeQL). Once reviewed and green, it is merged into main; the checks run again, the production database is migrated, then Railway deploys the API. Vercel deploys the front end on each push to main.">
</p>

The `main` branch is protected: changes only get in through a reviewed pull request whose checks are all green, tests and security scans included. Each merge migrates the production database, then Railway deploys the API; if a migration fails, nothing is deployed and the previous version stays online. Vercel deploys the front end on each push to `main` that touches it (`apps/web`, `packages/shared` or the lockfile), and builds a preview for each pull request.

### Setting up the Vercel project

The settings that are not in `apps/web/vercel.json`, done once in Vercel's dashboard:

| Setting | Value |
| --- | --- |
| Root Directory | `apps/web`, with « Include files outside the root directory » on (the install runs at the repository's root and builds `packages/shared`) |
| Framework, install and build commands | from `apps/web/vercel.json` (Next.js, `npm ci` at the root, `next build`) |
| Node.js version | 22.x (`engines` in `apps/web/package.json`) |
| `API_URL` | the API's public Railway URL, `https://…up.railway.app` |
| `RELAY_SECRET` | `openssl rand -base64 48`, the same value in Railway's API variables |

On Railway, also set the API's `CORS_ORIGIN` to the front end's address. The browser never calls the API directly (everything goes through the `/api` relay), so this only keeps CORS from allowing anything else.

## Built with AI

Kanbase is also an exercise in AI-assisted development with Claude Code: specification first, one task per branch and per reviewed pull request, tests written before the code (TDD). The conventions and decisions made along the way are kept up to date in [CLAUDE.md](CLAUDE.md) (in French).
