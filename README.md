<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/lockup-dark.svg">
    <img src="docs/assets/lockup-light.svg" width="172" height="48" alt="Kanbase">
  </picture>
</h1>

<p align="center">A personal kanban, deliberately simple, to organize side projects and freelance work.</p>

Kanbase keeps the essentials of Trello for a single user: boards, lists, and cards you move around with drag and drop, each card with a checklist, a priority and a due date.

**Project status**: the API is done, tested and deployed ([live documentation](https://kanbase-production.up.railway.app/docs)). The Next.js front end is under way: its foundation is in place (styles, themes, API relay, tests), the pages come next.

## Features

- User account (email and password), cookie-based session
- Boards, each created with three lists: « À faire », « En cours », « Terminé » (to do, in progress, done)
- Reorderable lists and cards; cards move from one list to another
- On each card: Markdown description, priority (low, medium, high), due date, checklist, archiving
- Each user only sees their own boards

## Stack

| Part      | Technologies                                                                                |
| --------- | ------------------------------------------------------------------------------------------- |
| API       | NestJS 12, TypeScript, Prisma 7, PostgreSQL 17                                              |
| Front end | Next.js 16 (App Router), React 19, TanStack Query, the Kanbase design system (CSS), dnd-kit |
| Tests     | Vitest, Supertest (API), Testing Library (web), Playwright (web, against the real API)      |
| Tooling   | npm workspaces, oxlint, Prettier, Podman or Docker Compose                                  |
| CI/CD     | GitHub Actions, CodeQL, Trivy, Railway (API and database), Vercel (front end, to come)      |

## Architecture

```mermaid
flowchart LR
  browser(["Browser"])

  subgraph vercel["Vercel (to come)"]
    web["Next.js front end<br/>apps/web"]
    relay["/api/* relay<br/>src/proxy.ts"]
  end

  subgraph railway["Railway"]
    api["NestJS API<br/>apps/api"]
    db[("PostgreSQL 17")]
  end

  shared["packages/shared<br/>types shared by both apps"]

  browser -- "pages" --> web
  browser -- "/api/* with the session cookie" --> relay
  relay -- "same request, client IP<br/>in X-Forwarded-For" --> api
  api -- "Prisma 7" --> db
  shared -.- web
  shared -.- api
```

- **One origin for the browser.** It only talks to the front end. The front end relays `/api/*` to the API, so the session cookie (`HttpOnly`, a JWT valid for 7 days) stays a first-party cookie, and the API needs no CORS for the browser.
- **The client's IP reaches the API.** The relay sends it in `X-Forwarded-For`, so the login rate limit (5 attempts per IP and email every 15 minutes) counts per user, not per front-end server.
- **The API owns the data.** Every query is filtered by the signed-in user; another user's resource answers `404`. The API checks the database on `GET /health`, which Railway uses before putting a version online.
- **Shared types.** `packages/shared` holds the request and response types and constants (such as the 41 board icons) used by both apps.

## Repository layout

```
apps/
  api/              NestJS REST API → see apps/api/README.md
  web/              Next.js front end → see apps/web/README.md
packages/
  shared/           types shared by the front end and the API
docs/assets/        logo: symbol (logo-*.svg) and full logo with the name (lockup-*.svg)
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

| Command                | Effect                                                                                       |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| `npm run build`        | builds `packages/shared`, the API, then the front end                                        |
| `npm run lint`         | oxlint, with type-aware rules, on every workspace                                            |
| `npm run format:check` | Prettier on every workspace                                                                  |
| `npm run typecheck`    | `tsc --noEmit` on every workspace                                                            |
| `npm test`             | unit tests of the API and the front end                                                      |
| `npm run test:e2e`     | API end-to-end tests, on a real Postgres database (`kanbase_test`, created on the fly)       |
| `npm run test:e2e:web` | Playwright tests of the front end against the real API (after `npm run build`, see apps/web) |

API-specific commands (database, formatting, debug mode) are in [apps/api/README.md](apps/api/README.md), front-end ones in [apps/web/README.md](apps/web/README.md).

## Quality and deployment

```mermaid
flowchart TB
  pr(["Pull request"])
  checks["<b>Checks, in parallel</b><br/>Quality: lint · format · types<br/>Unit tests: API · web<br/>API e2e tests + migrations match the schema<br/>Web e2e tests: Playwright on the real API<br/>Build + Trivy scan of both Docker images<br/>Dependency audit · CodeQL"]
  merge{{"Reviewed and green: merge into main"}}
  migrate["Checks run again on main,<br/>then migrate the production database"]
  railway(["Railway deploys the API<br/>after a green CI and /health"])
  vercel(["Vercel deploys the front end<br/>(to come)"])

  pr --> checks --> merge --> migrate --> railway
  merge -.-> vercel
```

Every pull request runs the GitHub Actions CI. The `main` branch is protected: changes only get in through a reviewed pull request whose checks are all green.

- **Quality and tests**: oxlint, Prettier and `tsc` on every workspace; unit tests; API end-to-end tests on a test Postgres, then a check that the migrated database matches the Prisma schema exactly; Playwright tests of the built front end against the built API, on their own database.
- **Security**: `npm audit` (high and critical, dev dependencies included, since the Prisma CLI touches the production database); CodeQL with the `security-extended` queries; a Trivy scan of both Docker images, which fails on a fixable high or critical CVE. The images run with `node` only (no npm). Dependabot alerts and security updates, secret scanning and push protection are enabled in the repository settings.
- **Deployment**: on every merge into `main`, the checks run again, then the CI applies the migrations to the production database. Railway waits for the CI, builds the API image and only puts it online if `/health` answers. If a migration fails, nothing is deployed and the previous version stays online. A migration must stay compatible with the version still running: add first, deploy, then remove.

## Built with AI

Kanbase is also an exercise in AI-assisted development with Claude Code: specification first, one task per branch and per reviewed pull request, tests written before the code (TDD). The conventions and decisions made along the way are kept up to date in [CLAUDE.md](CLAUDE.md) (in French).
