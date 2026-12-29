<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/lockup-dark.svg">
    <img src=".github/assets/lockup-light.svg" width="172" height="48" alt="Kanbase">
  </picture>
</h1>

<p align="center">A minimal, open-source kanban board for personal projects, alone or with a few people.</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="apps/web/src/features/landing/shots/board-en-dark.png">
    <img src="apps/web/src/features/landing/shots/board-en-light.png" width="880" alt="A Kanbase board, « Photo studio website »: the sidebar lists the user's boards on the left; three lists, To do, In progress and Done, hold cards showing their priority, due date and checklist progress; at the top, the people on the board, the Share button, a card filter and the Archives button.">
  </picture>
</p>

Kanbase keeps the essentials of a kanban: boards, lists, and cards you move around with drag and drop, each card with a checklist, a due date and, when it matters, a priority.

**Status**: the first version is complete, tested and online: the [web app](https://kanbase-five.vercel.app) on Vercel and the API on Railway ([API documentation](https://kanbase-production.up.railway.app/docs)).

## Features

- An account with email and password, which you can change along with your name, and a link by email when you forget the password or need to confirm your address
- Boards in the color of your choice, searchable and sortable, each starting with three lists: to do, in progress, done
- Lists and cards moved by drag and drop, with the mouse, on a touch screen or from the keyboard
- Cards with a rich-text description, a checklist, a due date and an optional priority
- A "My tasks" page gathering your cards to do from all your boards, by due date
- Boards shared by email: the people you invite can change everything on them and be assigned to cards, and see each other's changes within seconds
- A filter on each board, and archives to put cards aside without losing them
- French and English; light, dark or system theme; usable on a phone

## Documentation

| Document | What it covers |
| --- | --- |
| [Product requirements](docs/PRD.md) | what Kanbase does and why: scope, user stories, product rules, roadmap |
| [Technical design](docs/TECHNICAL.md) | how it is built: architecture, data model, API, deployment, CI/CD |
| [Security](docs/SECURITY.md) | how accounts and data are protected, the known limits, how to report a vulnerability |
| [Design system](docs/DESIGN.md) | how the interface looks and behaves: colors, typography, components |
| [API](apps/api/README.md) and [web app](apps/web/README.md) READMEs | running, testing and working on each app |
| [CLAUDE.md](CLAUDE.md) | the conventions and pitfalls the AI assistant follows |

## Stack

| Part      | Technologies                                                                              |
| --------- | ----------------------------------------------------------------------------------------- |
| API       | NestJS 12, TypeScript, Prisma 7, PostgreSQL 17                                            |
| Front end | Next.js 16 (App Router), React 19, Tailwind 4, shadcn/ui (Radix), TanStack Query, dnd-kit |
| Tests     | Vitest, Supertest, Testing Library, Playwright                                            |
| CI/CD     | GitHub Actions, CodeQL, Trivy, Railway, Vercel                                            |

## Architecture

<p align="center">
  <img src=".github/assets/diagrams/architecture.svg" width="880" alt="Architecture: the browser talks only to the Next.js front end (Vercel), which relays /api/* with the client IP and a shared relay secret to the NestJS API on Railway, backed by PostgreSQL 17 through Prisma 7. packages/shared holds the types used by both apps.">
</p>

The browser only talks to the front end, which relays `/api/*` to the API, so the session cookie stays on one site. The API owns the data and only ever returns the boards the signed-in user owns or was invited to. Every change reaches production through a reviewed pull request and a CI that runs the tests and security scans. More in the [technical design](docs/TECHNICAL.md).

## Running locally

Requirements: Node.js 22 or later, and Podman or Docker with Compose.

```sh
git clone https://github.com/loic-src/kanbase.git
cd kanbase
npm install                                # installs everything, builds packages/shared, generates the Prisma client
cp apps/api/.env.example apps/api/.env     # then replace JWT_SECRET (openssl rand -base64 48)
podman compose up -d db                    # Postgres on port 5432 (or docker compose)
npm run db:deploy -w @kanbase/api          # creates the tables
npm run start:dev -w @kanbase/api          # API on http://localhost:3000
npm run dev -w @kanbase/web                # front end on http://localhost:3001 (in another terminal)
```

Then open http://localhost:3001. The API's interactive documentation is at http://localhost:3000/docs, and `GET /health` should answer `"database":"up"`.

To run the database, the migrations and the API in containers, as in production:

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

The other commands (database, Playwright tests, screenshots) are in the [API](apps/api/README.md) and [web app](apps/web/README.md) READMEs.

## Repository layout

```
apps/
  api/              NestJS REST API
  web/              Next.js front end
packages/
  shared/           types shared by the front end and the API
docs/               product, technical, security and design documents
.github/assets/     logo and diagrams used by the documentation
.github/workflows/  CI
compose.yaml        Postgres, migrations and API in containers
CLAUDE.md           conventions for the AI assistant
```

## Built with AI

Kanbase is also an exercise in AI-assisted development with Claude Code: specification and design first, one task per branch and per reviewed pull request, tests written before the code. How that worked is described at the end of the [technical design](docs/TECHNICAL.md#how-the-project-is-built).

## License

[MIT](LICENSE)
