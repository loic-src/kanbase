# Kanbase

Kanban for one person or a few (boards shared by invitation), deliberately simple. npm workspaces monorepo, 100 % TypeScript.

```
apps/api/         NestJS 12 (REST API), ESM
apps/web/         Next.js 16 (App Router), the front end
packages/shared/  types shared by the front end and the API, compiled by tsc to dist/
```

This file keeps only the rules and the pitfalls. The rest is in `docs/`: `PRD.md` (the product: user stories, product rules, roadmap), `TECHNICAL.md` (architecture, the API and its rules, deployment, CI), `SECURITY.md` (how accounts and data are protected, known limits, reporting; GitHub shows it as the security policy) and `DESIGN.md` (the interface: tokens, components, behaviors). The READMEs present the project and explain how to run it. Do not copy those documents here.

## Commands

From the root: `npm install` (compiles `packages/shared`, generates the Prisma client), `npm run build`, `npm run lint` (type-aware oxlint), `npm run format:check` (Prettier, root `.prettierrc`), `npm run typecheck` (the web runs `next typegen` first), `npm test` (Vitest, API + web), `npm run test:e2e` (API, Vitest + Supertest), `npm run test:e2e:web` (Playwright, after `npm run build`). Landing page screenshots: `npm run screenshots` in `apps/web` (after `npm run build`), to run again whenever the board page changes.

- Postgres alone: `podman compose up -d db`; full stack: `podman compose up -d --build`.
- `apps/api`: `npm run start:dev`, `npm run db:migrate`, `npm run prisma:generate`. Swagger: http://localhost:3000/docs.
- `apps/web`: `npm run dev` (port 3001, API at `API_URL`, default http://localhost:3000; from a phone, its IP must be in `allowedDevOrigins` in `next.config.ts`).
- First run: copy `apps/api/.env.example` to `.env` (and `apps/web/.env.example` to `.env.local` if needed); `npx playwright install chromium` in `apps/web`.
- **Prettier: run it from `apps/web` or `apps/api`, never from the root over the whole repo** (it would reformat `kanbase-tokens.css`, which breaks its test).
- Run only the tests concerned, before the PR too (Playwright's for the screens that change): the CI runs them all, and `main` requires it. The full suite locally, once before the PR, only for a risky change: sign-in and accounts, access to data, migrations, `packages/shared`, dependencies. Once the PR is open, check the CI and fix what fails before calling it ready to merge.

## API conventions (`apps/api`)

- **TDD** for every behavior: a failing test first, for the right reason, then the minimal code. Configuration (compose, Dockerfile, CI) is checked by running the commands.
- e2e tests: routes on a real Postgres, never a Prisma mock; app through `createTestApp` (`test/support/app.ts`, applies `configureApp()`). Database `kanbase_test`, created and migrated by `test/support/global-setup.ts`, which refuses any database whose name does not end in `_test`. e2e files run serially.
- e2e helpers: `signUp(app, email?)` (agent with its cookie), `resetDb(app)` in `beforeEach`, `createBoard` / `getBoard` (`test/support/fixtures.ts`). Rate limit: a fresh app per test (`login-rate-limit.e2e-spec.ts`); elsewhere, fewer than 5 failed sign-ins per email and per file (successful ones do not count).
- Every business route has its access tests: a stranger gets 404 and the resource stays intact (each resource's file), an editor (`shareBoard()`, `board-access.e2e-spec.ts`) can do what their role allows, a removed member gets 404 (`members.e2e-spec.ts`).
- Relative ESM imports with `.js`. Global configuration (pipes, CORS, middlewares) in `src/app.setup.ts`. Environment variables validated in `src/config/env.ts`, documented in `.env.example`, read through `ConfigService<Env, true>`.
- Vitest uses `unplugin-swc` (decorator metadata); outside Nest, a file with class-validator decorators imports `reflect-metadata`.
- Prisma 7: `prisma.config.ts`, client in `src/generated/prisma` (import `../generated/prisma/client.js`), adapter `@prisma/adapter-pg`, access through `PrismaService`. On a `Json?` column, `null` writes the JSON `null`: clear it with `Prisma.DbNull`.
- **Auth**: global `AuthGuard`, `@Public()` for the exceptions, `@CurrentUser()`. Never a raw `User` entity: `UserResponseDto.from()`.
- **Emails**: only through `Mailer` (`src/mail/mailer.ts`), after the answer when it must not reveal an account; never a link or an address in the logs, never the user's name in an email. In e2e tests, `TestMailer` (`test/support/app.ts`) keeps them.
- **Emails' language**: `requestLocale(req)` (`Accept-Language`, set by `apiFetch()`), not a new body field, which the API still online would refuse (Vercel deploys first).
- **Access**: every query filters by the user through `accessibleBy(userId)` (`boards/board-access.ts`), never `{ userId }`, which forgets the editors; in the write itself too, not only in a check before it. Not a member: 404, never 403. What only the owner can do: `assertOwner()`, 403 for an editor. `Board.userId` is the owner, who never has a `BoardMember` row. `:id` validated by `ParseUUIDPipe`.
- **Changing a board** (its fields, lists, cards, checklists, members, invitations): always through `changeInBoards()`, or `changeBoards()` as the first step of the transaction (after `lockSignedInUser()` when both are needed). It takes the only lock, the board's, and raises `Board.version`, without which other browsers would not see the change. No other row lock: two orders would deadlock. A refused invitation carries a `code` (`refusal()`, `InvitationRefusal` in `shared`).
- **DTOs** (`whitelist` + `forbidNonWhitelisted`): `@TextField(max)` (trimmed, not empty), `@PositionField()` (without a position: `positionAfter(max)`; in the service, positions are read and written within `changeInBoards()`, then `makeRoom()` for one the client chose), `@ColorField()`, `@Omittable()` for an optional field that cannot be null. `@IsOptional()` lets `null` through: only for clearable fields (`description`, `priority`, `dueDate`). No `PartialType()`.
- **Swagger** (`/docs`, tested by `api-docs.e2e-spec.ts`): every route has `@ApiOperation`, its success response with a `*ResponseDto` (which implements the `shared` type), `@ApiErrors({ status: when })`, `@ApiId()` for an id in the path, `@ApiSession()` unless `@Public()`; every field has a description. A `string | null` field needs `type: String`. The Nest CLI plugin is not used: Vitest (SWC) would not see it.
- Types exposed to the front end: `packages/shared`, then `npm run build -w @kanbase/shared`.
- **Migrations**: compatible with the version still online (add, deploy, then remove). A data migration puts its queries after `-- Backfill`, replayed by a test through `backfill(migration)` (`test/support/migration.ts`).

## Front end (`apps/web`)

- **Styles**: Tailwind 4 + shadcn/ui (Radix). `src/styles/ds/kanbase-tokens.css` holds the token values and is their source: change them there (see `docs/DESIGN.md#in-the-code`). `globals.css` exposes them (`@theme`); `dark:` follows `data-theme`. No hard-coded value (color, radius, font): utilities derived from the tokens.
- **Components**: generic and free of business logic in `src/components/ui/`; shadcn only for complex interactive components (`npx shadcn@4.24.1 add <name>`, then review and restyle), the rest by hand with `cva` + `cn()`. A link that looks like a button takes `buttonVariants()`; hover/press in `not-disabled:`, never `enabled:`. Lucide icons.
- **Layout**: anything specific to a feature in `src/features/<feature>/`; `src/app/` keeps only thin pages.
- **API calls**: always `apiFetch()` (`src/lib/api.ts`, `/api/*` relayed by `src/proxy.ts`, throws `ApiError`). TanStack Query, no retry on a 4xx.
- **Errors by their cause**: what the user typed (validation, 400, 401, 409, 429) stays in the form; a technical problem (`isTechnicalError()`) goes to a toast that names the action, with Retry (`useFailureToast()`: `fail(action, retry)`, `clear(action)`), and the dialog keeps its input. Never the API's raw message: `describeError()`. Only page loading panels keep their message.
- **Mutations**: what takes one click shows at once (`useOptimisticChange()`, `features/board/queries.ts`): moves, checking, priority, due date, archive/restore, list color and status, deleting a checklist item, declining or canceling an invitation (`useTakeOff()`, `features/sharing/queries.ts`). On failure, only what the change touched goes back (the rest of the cache is kept) and a toast offers Retry. Sent one at a time per board (moves in their own queue), reloaded after the last one. What is typed (titles, names, description) waits for the board to reload, so that a refusal stays in the form. Mutations go out even offline (`networkMode: 'always'`): they fail at once instead of waiting silently. "Connection lost" does not rely on the browser alone (`navigator.onLine` stays true with Wi-Fi off on 4G): `apiFetch()` keeps `connection` (`src/lib/connection.ts`) up to date. A form keeps its own `sending` state rather than a parent's `isPending`.
- **Languages**: French and English (next-intl, without routing; cookie `kanbase-locale`). No hard-coded interface text: `messages/fr.json` and `en.json`, same keys (tested). Dates in `TIME_ZONE` (`Europe/Paris`). User content is never translated.
- **Next 16**: read the relevant guide in `node_modules/next/dist/docs/` before using a Next API.
- **Tests**: TDD. In English, data and interface (`renderIntl()` and Playwright default to `en`); French only where the language is what is tested. Vitest + Testing Library (jsdom), without jest-dom; `beforeEach(() => { … })` with braces; spies created in `beforeEach` (`restoreMocks: true`). Next has its own `role="alert"`: find a toast by its text. Playwright (`e2e/`) against the real built API (ports 3100/3101, emails kept by `e2e/mail-server.ts` on 3102, database `kanbase_web_test`); helpers in `e2e/support.ts`.

- **Changes by others**: `useBoardWatch()` asks for the board's version (key `['board-version', id]`, outside `BOARDS_KEY` on purpose) and loads the board again when it is behind, except while something is saved or dragged: anything that can be dragged sets `data-dragging`. A board can therefore change at any time: a field being typed in keeps its own draft, and a form sends only what was changed in it, compared with the text as the typing began, not with the board's current one.

### Known pitfalls

- No React `<title>` in a component: titles go through `generateMetadata` (Next streams its metadata, the last `<title>` mounted would win).
- `?card=` is written with `history.pushState` / `replaceState`, not `router.push` (which writes the history after a server round trip).
- Deleting a board: `refetchType: 'none'` before `router.replace`, otherwise the page reloads and shows "not found".
- Escape in a field of a Radix modal: `data-own-escape` on the field or an ancestor, read by `onEscapeKeyDown`.
- An area containing `sr-only` elements must be `relative`, otherwise they widen the page on a phone.
- Radix sets its outside-click listener after a `setTimeout(0)`: in Playwright, wait for the modal to have the focus.
- Tiptap gives the focus back to the text one frame later (`focus()`): in a test, wait for the editor to have the focus before opening a Radix popover, otherwise that late focus closes it.
- Archives panel (`Drawer`) + card modal, two sibling Radix dialogs: for a few ms after the modal opens, Radix does not yet count it as the top layer and Escape closes the panel. In Playwright, wait 100 ms before Escape (`escapeLikeAPerson()`, `e2e/archives.spec.ts`); measure or click by position only after the panel has slid in (`getAnimations()`). An archive row's title covers the row (`after:inset-0`): a `locator.click()` on what it covers waits forever, click with `page.mouse`.
- A Radix modal puts `pointer-events: none` on the `body` and counts a click outside it as "outside": the `Toaster`s have `pointer-events-auto`, and `Modal`, `Dialog`, `Drawer` ignore a click in a toast (`fromToast()`), otherwise Retry would close the dialog. jsdom does not see the first point: only Playwright catches it.
- A lone email field that is not a sign-in (inviting someone): Bitwarden takes it for one and opens its menu over the dialog. It ignores `autocomplete="off"` and, by default, `data-bwignore`, but skips a field with "find" or "search" in its `name`: keep `name="find-person"`.
- dnd-kit: the `KeyboardSensor` option is `coordinateGetter` (no "s"; a wrong name passes type checking); the arrows follow the board's order (`keyboardTarget()`), because the lifted card, tilted, overlaps its neighbors. In Playwright, wait for the pick-up announcement, then a short moment before an arrow (`pickedUp()`, `e2e/drag.spec.ts`): dnd-kit listens to the arrows after a `setTimeout(0)`. After a drop, dnd-kit swallows every click for 50 ms: in Playwright, wait before clicking. The floating preview (`DragOverlay`) is used to compute the target: it must have the element's shape (a collapsed list lifts as a strip).

## Docker and CI

- `apps/api/Dockerfile`, multi-stage, from the root: `runtime` (the API alone, without the Prisma CLI) and `migrate` (`prisma migrate deploy`). Both images remove npm, npx, corepack and yarn (CVEs reported by Trivy); the `build` stage, which `migrate` starts from, removes the linter (`tsgolint` is a Go binary with CVEs of its own).
- `prisma` is a dev dependency, but `npm ci --omit=dev` keeps it (optional peer of `@prisma/client`): the `prod-deps` stage uninstalls it with npm 11 and fails if it remains.
- CI (`.github/workflows/ci.yml`): quality, unit tests, API e2e (+ `prisma migrate diff --exit-code`), web e2e, `npm audit --audit-level=high`, build + Trivy; on `main` only, the production migration (secret `PRODUCTION_DATABASE_URL`) before Railway deploys. CodeQL on every PR. No `dependabot.yml` (security alerts only).
- `overrides` (root package.json): `effect`, `minimatch` and `mysql2`, to remove once their parents update.

## Workflow

- A plan before any code on a non-trivial feature (in the scratchpad, never in `docs/`, which holds only the design documents).
- One task = one branch = one PR reviewed before merging. No direct push to `main`.
- After each generation: lint, typecheck, the tests concerned, format.
- Sensitive PR (sign-in and accounts, security, access to data, migrations): run `/code-review` before calling it ready to merge, fix the real problems, and say in the PR what it found. Not for visual or text changes.
- **Meaningful tests rather than many.** Before writing one: which behavior, what real risk, already covered?, at which level (unit for isolated logic, API e2e for routes, Playwright for critical journeys). Observable behavior, not implementation; business rules, security, isolation and data integrity first. No duplicate of an existing test (even at another level), no test of purely visual rendering. When changing a feature, review its tests first; adapt or remove the obsolete ones, never a meaningful test just to make the suite pass.
- Every PR updates the documents it touches: READMEs and `docs/` (in English, written for humans: explain before naming the code), diagrams included (hand-written SVG in `.github/assets/diagrams/`, dark theme through `prefers-color-scheme`). The READMEs stay short: presentation and getting started; details go in `docs/`.
- **American English** everywhere (interface, code, comments, docs, commits): color, behavior, organize, canceled, center, "check" a box rather than "tick". Exception: the migrations already applied (editing one changes its checksum).
- The design system and mockups in Claude Design are not updated with each change, token values included: only on request. `docs/DESIGN.md` is the reference.
- No secret in the repo; `.env` is ignored by Git.

## Decisions not to undo without a reason

- Swagger at `/docs` (the front end relays `/api/*`).
- `GET /health` checks the database (`SELECT 1`, 2 s): used by the Railway and compose health checks.
- Sign-in limit per IP + email pair (not IP alone, since the front end relays everything; not email alone, since anyone could lock an account), on failures only: a successful sign-in resets the counter (`login-attempts.ts`). Counters in memory: a single API instance.
- `trust proxy` = 1 (Railway), never more: a client could forge `X-Forwarded-For`. Behind Vercel, the API sees Vercel's servers: the `proxy.ts` relay sends the client's IP with `RELAY_SECRET` (same value on both sides), and the API trusts that IP only with the secret (`relayed-client-ip.middleware.ts`). The relay is trustworthy only behind Vercel.
- A wrong current password (`PATCH /auth/email`, `/auth/password`) answers 403, not 401: the front end treats every 401 as a lost session and leaves for `/login`. These routes share the sign-in counter.
- Password reset: the token goes after `#` in the link (never `?`, which servers log), and is used by the POST only. `User.sessionVersion`, in the JWT, closes the open sessions; a JWT without a version counts as 0.
- `/confirm-email` confirms as soon as it runs (no second click, the user's choice; a mail scanner that runs pages may confirm too), and the link stays valid until it expires (`EmailConfirmation` row kept). `emailVerified` missing is not `false`: the banner shows on `false` only.
- An accepted invitation is kept, tied to the editor by `joinedId` (a second click on the link leads to the board); the database deletes it with the member, and `MembersService.remove()` deletes one still waiting for their address, so that an old link never brings a removed person back. The email never quotes the owner's name nor the board's title, and their address only when it is an ordinary one (`PLAIN_ADDRESS`): no free text in an email to a stranger.
- A change of email under way is an unexpired `EmailConfirmation` row whose address differs from the account's (`pendingEmail`); changing or resetting the password deletes it. Only a confirmed address is replaced through a link; one never confirmed is replaced at once.
- Vercel deploys on every push to `main` (`apps/web/vercel.json`: install at the root, build skipped if neither the front end, nor `shared`, nor the lockfile change), before the CI's migration: a data migration must take this into account.
- The invitation being answered stays in `sessionStorage` while its guest signs in or up (`features/sharing/invitation-store.ts`): neither its token nor the address invited may go in a page's address, `?next=` included. `/invitation` is neither a protected page nor a sign-in page: it handles its own 401.
- `RichText` draws the description without Tiptap (custom rendering of the nodes and marks the API accepts); only the editor loads Tiptap, through `next/dynamic`. A node or mark added to the editor must also be added to `RichText` and to `richTextProblem()`.
- Cards are filtered on the front end; `GET /boards/:id` returns everything, archived cards included.
- No board icon (dropped on 2026-12-08); the rail's badge (color + initials, `boardInitials()`, full name in a tooltip) is not one. A board's description is plain text, edited only through "Edit…" (« Modifier… »).
