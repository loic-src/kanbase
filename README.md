<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo-light.svg" width="96" height="96" alt="Kanbase logo: three cards stacked like stairs">
  </picture>
</p>

<h1 align="center">Kanbase</h1>

<p align="center">A personal kanban, deliberately simple, to organize side projects and freelance work.</p>

Kanbase keeps the essentials of Trello for a single user: boards, lists, and cards you move around with drag and drop, each card with a checklist, a priority and a due date.

**Project status**: the API is done, tested and deployed ([live documentation](https://kanbase-production.up.railway.app/docs)). The Next.js front end comes next.

## Features

- User account (email and password), cookie-based session
- Boards, each created with three lists: « À faire », « En cours », « Terminé » (to do, in progress, done)
- Reorderable lists and cards; cards move from one list to another
- On each card: Markdown description, priority (low, medium, high), due date, checklist, archiving
- Each user only sees their own boards

## Stack

| Part                | Technologies                                                        |
| ------------------- | ------------------------------------------------------------------- |
| API                 | NestJS 12, TypeScript, Prisma 7, PostgreSQL 17                      |
| Front end (to come) | Next.js, Tailwind, shadcn/ui, dnd-kit, TanStack Query               |
| Tests               | Vitest, Supertest (API), Playwright (user journeys, to come)        |
| Tooling             | npm workspaces, oxlint, Prettier, Podman or Docker Compose          |
| CI/CD               | GitHub Actions, Railway (API and database), Vercel (front, to come) |

## Repository layout

```
apps/
  api/              NestJS REST API → see apps/api/README.md
  web/              Next.js front end (to come)
packages/
  shared/           types shared by the front end and the API
docs/assets/        logo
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
```

The interactive API documentation is then at http://localhost:3000/docs, and `GET /health` should answer `"database":"up"`.

To run everything in containers, as in production (Postgres, migrations, then the API):

```sh
podman compose up -d --build
```

## Commands

Run from the repository root:

| Command             | Effect                                                                                 |
| ------------------- | -------------------------------------------------------------------------------------- |
| `npm run build`     | builds `packages/shared`, then the API                                                 |
| `npm run lint`      | oxlint, with type-aware rules                                                          |
| `npm run typecheck` | `tsc --noEmit` on every workspace                                                      |
| `npm test`          | unit tests                                                                             |
| `npm run test:e2e`  | API end-to-end tests, on a real Postgres database (`kanbase_test`, created on the fly) |

API-specific commands (database, formatting, debug mode) are in [apps/api/README.md](apps/api/README.md).

## Quality and deployment

Every pull request runs the GitHub Actions CI: lint, format and typecheck, unit tests, end-to-end tests on a test Postgres, build and Docker images. The `main` branch is protected: changes only get in through a pull request with a green CI.

On every merge into `main`, the CI applies the migrations to the production database, then Railway deploys the new API version. If a migration fails, nothing is deployed and the previous version stays online.

## Built with AI

Kanbase is also an exercise in AI-assisted development with Claude Code: specification first, one task per branch and per reviewed pull request, tests written before the code (TDD). The conventions and decisions made along the way are kept up to date in [CLAUDE.md](CLAUDE.md) (in French).
