# Kanbase — Technical design

Kanbase is a TypeScript monorepo with two applications: a REST API (NestJS, PostgreSQL) on Railway and a web front end (Next.js) on Vercel. The browser only ever talks to the front end, which relays API calls, so the session cookie stays on one site.

This document explains **how Kanbase is built and why**. What the product does is in [PRD.md](PRD.md); how the interface looks and behaves is in [DESIGN.md](DESIGN.md). Day-to-day instructions (commands, tests, scripts) are in the [README](../README.md) and in each app's README.

## Overview

<p align="center">
  <img src="../.github/assets/diagrams/architecture.svg" width="880" alt="Architecture: the browser talks only to the Next.js front end (Vercel), which relays /api/* with the client IP and a shared relay secret to the NestJS API on Railway, backed by PostgreSQL 17 through Prisma 7. packages/shared holds the types used by both apps.">
</p>

The repository holds three packages, managed as npm workspaces:

| Package | Role |
| --- | --- |
| `apps/api` | The REST API. It owns the data and enforces every rule: who may see what, what is valid. |
| `apps/web` | The web front end: pages, interface and the relay to the API. |
| `packages/shared` | Types and constants both sides use (the color palette, the shape of a board, the rich-text rules), so the two cannot drift apart. |

Everything is TypeScript, from the database schema to the interface.

## Stack

| Part | Choice | Why |
| --- | --- | --- |
| API | NestJS 12, ESM | Clear modules (accounts, boards, invitations, lists, cards, checklist), dependency injection, validation built in. |
| Database | PostgreSQL 17 with Prisma 7 | Simple relations; a typed client and versioned migrations generated from one schema. |
| Authentication | JWT in an `httpOnly` cookie, passwords hashed with argon2id | Little code, everything stays in the API; the browser sends the cookie by itself and scripts cannot read it. |
| Front end | Next.js 16 (App Router), React 19 | Server rendering for the first paint, and a server-side relay to the API. |
| Server state | TanStack Query | Caching, reloading after a change, and changes shown immediately then rolled back on failure. |
| Interface | Tailwind 4 and shadcn/ui (Radix), restyled with the design system's tokens | Accessible building blocks for the complex parts (dialogs, menus, popovers), hand-written components for the rest. |
| Drag and drop | dnd-kit | Handles mouse, touch and keyboard, with screen-reader announcements. |
| Rich text | Tiptap (editor only) | A visual editor whose document is saved as is. |
| Languages | next-intl | French and English without a language in the URL. |
| Emails | Resend, over its HTTPS API | One request, no library; Railway blocks SMTP on its smaller plans. A single file knows the service (`apps/api/src/mail/mailer.ts`), so changing it touches nothing else. |
| Tests | Vitest, Supertest, Testing Library, Playwright | See [Testing](#testing). |
| Quality | oxlint (type-aware), Prettier, `tsc --noEmit` | oxlint instead of ESLint: much faster. |
| Local environment | Podman or Docker Compose | Postgres alone for development, or the whole stack in containers. |

## Data model

Ten PostgreSQL tables: five for the hierarchy, from the user down to the checklist items; two for the people who share a board or are invited to it; one for those a card is assigned to; and two for the other links sent by email. Identifiers are UUIDs. Deleting a row deletes everything below it, from a user down to checklist items.

| Table | Main fields | Contains |
| --- | --- | --- |
| User | email (unique, lower-case), password hash, first name, last name, session version, date the email was confirmed (empty until then) | boards, links sent by email |
| Board | title, description (optional plain text), color, creation date, version (raised by every change) | lists |
| BoardMember | board, user, date they joined; one row per editor | — |
| BoardInvitation | board, address invited, hash of the token, expiry date, editor who joined with it (empty until then); at most one per board and address | — |
| List | title, position, color, whether it is done | cards |
| Card | title, description (rich text, optional), priority (optional), due date, position, archived | checklist items |
| ChecklistItem | text, done, position | — |
| CardAssignee | card, person it is assigned to; one row per person | — |
| PasswordResetToken | hash of the token, expiry date; at most one per user | — |
| EmailConfirmation | address to confirm, hash of the token, expiry date; at most one per user | — |

**Who shares a board.** A board has one owner, the user who created it, noted on the board itself; BoardMember holds the other people, its editors. The owner never has a row there. They join through an invitation (see [Security](#security)).

**Who a card is assigned to.** Any number of the people on its board, the owner included. The client sends the whole list, which replaces the previous one; someone who is not on the board is refused. Leaving a board, or being removed from it, takes a person off its cards, and a card moved to another board keeps only the people who are on that one too.

**Which cards are finished.** The list says it, not the card: every card in a list marked as done is finished, and taking it out reopens it. Several lists of a board can be done. A new board's last list ("Done") is; any other list starts as not done, and renaming a list changes nothing.

**Ordering, almost never renumbering.** Lists, cards and checklist items carry a decimal `position`. To put an item between two others, the client sends the average of their positions; to put it at the end, the server takes the last position plus one. Nothing else is renumbered, so a move is a single small update. The exception: dropping again and again in the same place halves the gap each time, and a decimal number eventually has no room left. Well before that, the server numbers the items 1, 2, 3… again, in the same order. Two items added at the same moment never share a position, since changes to a board are made one at a time (see below). Moving a card to another list changes its list and its position in the same request.

**One change at a time per board.** Every change to a board, or to anything in it, starts by locking the board's row and raising its version, in the same transaction. Positions, limits and rights are therefore read as they will be when written, even if two people act at the same moment: a card moved to a board someone cannot open, for instance, is already out of their reach. A single lock, always taken first, also means that two requests can never wait for each other. A change takes a few milliseconds, so the queue does not show.

**Rich text.** A card's description is stored as the editor's own document (Tiptap JSON, in a `jsonb` column), not as Markdown or HTML: what the user sees while writing is exactly what is stored, with no conversion back and forth. The API accepts only the formatting the editor offers (paragraphs, headings, lists, quotes, code blocks, horizontal rules, line breaks; bold, italic, strikethrough, code and links to `http`, `https` or `mailto` addresses) and refuses anything else, as well as a description with no text (send `null` to clear it) or one over 10,000 characters of text or 1,000,000 characters of JSON (short lines cost far more JSON than text). The two things PostgreSQL cannot store, a NUL character or half an emoji cut by another program, are replaced by "�" instead of being refused. The same check lives in `packages/shared`, so the front end's tests verify the editor against the API's own rule.

**Due dates** are stored at noon UTC, so a day stays the same day in every time zone from UTC−11 to UTC+11. What "today" is depends on where the user is: the API gives the dates, and leaves it to the client to count the days.

**Migrations** must stay compatible with the version still online: a column is added, the code using it deployed, and only then is the old one removed. This matters because the front end deploys before the database migration runs (see [Deployment](#deployment)).

The schema is `apps/api/prisma/schema.prisma`.

## API

A REST API with JSON bodies. Its interactive documentation (Swagger) is served at [`/docs`](https://kanbase-production.up.railway.app/docs), which explains every route: what it does, what it expects, what it answers and when it refuses. A test checks that no route or field is left without an explanation, and that the routes shown as needing a session are those that do. It is at `/docs` rather than `/api` so it is not confused with the front end's relay.

### Conventions

- **Access.** Every request is filtered by the signed-in user, directly or through the board. A board has members: its owner and its editors. Editors can do everything on it except delete it or remove someone else. To anyone who is not a member, or no longer is, the board and all it holds answer **404**, exactly like something that doesn't exist: the API never reveals that other people's data exists. An editor who tries what only the owner can do gets **403**, since they already know the board exists.
- **Validation.** Every body is validated. An unknown field, a value of the wrong type or out of range, or an identifier that is not a UUID answers **400**. Text is trimmed, then checked against the limits in the [PRD's product rules](PRD.md#product-rules).
- **Clearing a value.** The optional fields (a card's description, priority and due date, a board's description) are cleared by sending `null`. Other fields cannot be set to `null`.
- **Defaults on creation.** Without a position, an item goes at the end. Without a color, a board or list takes the next one in the palette ([rules in the PRD](PRD.md#product-rules)). A new board takes a `locale` (`fr` or `en`, English by default) that names its three lists.
- **Errors**: `401` without a valid session, `403` for a wrong current password (never `401`, which the front end takes for a lost session) or for what the user's role on the board does not allow, `400` for a link that no longer works, `404` for a resource you have no access to, or that another request deleted in the meantime, `409` for an email already used, a list that is not empty after all, or someone already on the board, `429` after too many wrong passwords or emails, with a `Retry-After` header in seconds. A refused invitation also carries a `code` (`ALREADY_INVITED`, `BOARD_FULL`…), so that the front end can say why without reading the API's message.

### Routes

| Method | Route | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | public | API and database status: `200` if the database answers within 2 s, `503` otherwise |
| `POST` | `/auth/register` | public | creates an account and opens a session |
| `POST` | `/auth/login` | public, limited | opens a session |
| `POST` | `/auth/logout` | signed in | closes the session |
| `GET` | `/auth/me` | signed in | the current user |
| `PATCH` | `/auth/me` | signed in | changes the first and last names |
| `PATCH` | `/auth/email` | signed in, limited | asks for a new email, given the current password; it takes effect once confirmed |
| `PATCH` | `/auth/password` | signed in, limited | changes the password, given the current one |
| `POST` | `/auth/forgot-password` | public, limited | emails a link to choose a new password; 202 whether the email has an account or not |
| `POST` | `/auth/reset-password` | public | sets the new password, given the link's token |
| `POST` | `/auth/email/confirm` | public | confirms an address, given the link's token |
| `POST` | `/auth/email/confirmation` | signed in, limited | sends a new link to confirm one's address, or the new one |
| `DELETE` | `/auth/email/confirmation` | signed in | cancels a change of email under way |
| `GET` | `/boards` | signed in | the boards I own or edit, with my role on each and its members, oldest first |
| `POST` | `/boards` | signed in | creates a board, with its three default lists |
| `GET` | `/boards/:id` | member | the whole board: its members, and its lists, cards (archived included) and checklists, sorted by position |
| `PATCH` | `/boards/:id` | member | changes the title, description or color |
| `GET` | `/boards/:id/version` | member | the board's version alone, to know whether the one shown is up to date |
| `DELETE` | `/boards/:id` | owner | deletes the board and everything in it |
| `GET` | `/boards/:id/members` | member | the owner, then the editors as they joined: name, email, role |
| `DELETE` | `/boards/:id/members/:userId` | member | the owner removes an editor, or an editor leaves; what they created stays, but its cards are no longer assigned to them |
| `GET` | `/boards/:id/invitations` | owner | invitations not accepted yet, expired ones included |
| `POST` | `/boards/:id/invitations` | owner, limited | emails an invitation; the owner must have confirmed their own address |
| `POST` | `/boards/:id/invitations/:invitationId/resend` | owner, limited | sends a new link, valid for 7 more days, which replaces the previous one |
| `DELETE` | `/boards/:id/invitations/:invitationId` | owner | cancels an invitation |
| `GET` | `/invitations` | signed in | invitations sent to my address, once confirmed |
| `POST` | `/invitations/:id/accept`, `/invitations/:id/decline` | signed in | joins the board, or declines |
| `POST` | `/invitations/link` | public | what an emailed link is about: the board, who invites, the address invited |
| `POST` | `/invitations/link/accept` | signed in | joins the board, and confirms one's address |
| `POST` | `/invitations/link/decline` | public | declines, given the link's token |
| `POST` | `/lists` | member | creates a list in a board |
| `PATCH` | `/lists/:id` | member | renames, moves or recolors a list, or says whether it is done |
| `DELETE` | `/lists/:id` | member | deletes the list and its cards; with `?onlyIfEmpty=true`, refuses a list that has some |
| `GET` | `/cards/mine` | signed in | my tasks on all my boards, most urgent first, those without a date last: not archived, not in a done list; every card of a board I am alone on, only those assigned to me on a shared one |
| `POST` | `/cards` | member | creates a card in a list |
| `PATCH` | `/cards/:id` | member | edits, moves (list and position), assigns or archives a card |
| `DELETE` | `/cards/:id` | member | deletes the card |
| `POST` | `/cards/:cardId/checklist` | member | adds a checklist item, unchecked, at the end |
| `PATCH` | `/checklist/:id` | member | checks, renames or moves an item |
| `DELETE` | `/checklist/:id` | member | deletes an item |

`GET /boards/:id` returns everything, archived cards included: filtering and the archives panel work in the browser, without another request.

## Security

**Sessions.** Signing in returns a JWT valid for 7 days in a cookie that scripts cannot read (`HttpOnly`), sent only to the same site (`SameSite=Lax`), and only over HTTPS in production. A global guard checks it on every request and reloads the user, so a deleted account loses access at once. Routes are protected by default; only those marked public (health, sign-up, sign-in, forgotten password, confirming an address, reading or declining an invitation's link) are not.

Each session also carries the account's session version. Raising that number, as changing or resetting the password does, closes every session opened before.

**Passwords** are hashed with argon2id. A failed sign-in gives the same answer in the same time whether the email exists or not, so the response leaks nothing. Changing the email or the password asks for the current password, checked before anything else: without it, the answer does not say whether the new email already has an account. Changing the password raises the session version, which closes every session, then opens a new one for the device in use.

**Forgotten passwords.** The link sent by email holds a random token (32 bytes), of which the database keeps only a hash: reading the database gives no working link.

- *Nobody learns who has an account.* The API answers before it looks for the account and sends the email, so neither the answer nor its timing depends on it. The counterpart: a failure to send is only written in the logs, without the address or the link.
- *The link stays private.* The token comes after the `#` of the address, a part browsers never send to a server, so it appears in no access log. The address of the site comes from the configuration, never from the request, which could be forged.
- *It works once.* Using a link deletes its token in the same transaction as the password change; of two simultaneous requests, only one succeeds. Opening the page does not use the link, so mail scanners that visit links do no harm.
- *It cannot flood a mailbox.* Three emails an hour per address, ten requests an hour per IP, counted in memory like failed sign-ins. An email that could not leave does not count, and the link sent before it keeps working. Changing the password starts the count over, since it cancels the links already sent: an intruder cannot use up the emails the owner needs to come back.
- *The email never quotes the account's name*: anyone can sign up with someone else's address, and would otherwise choose a text that Kanbase sends them.

**Confirming an address.** The link follows the same rules as the one for forgotten passwords (random token kept as a hash, after the `#`, sent after the answer), with three differences:

- *The click in the email is enough.* The page confirms by itself once it runs in a browser; loading its address confirms nothing. A mail scanner that runs pages could therefore confirm an address in its owner's place: a rare case, accepted to spare everyone a second click.
- *It can be used again until it expires.* Confirming twice changes nothing, and someone who clicks the email again should not read that something went wrong.
- *It is tied to an address, not only to an account*: once an email is replaced, the link sent to the old one confirms nothing.

**Changing one's email.** The new address waits in the `EmailConfirmation` row: a change is under way when that row, not expired, names another address than the account's. The same link and the same page then confirm the address and put it in place, in one transaction.

- *A typo or a stolen session takes nothing away.* The current address keeps signing in and receiving "forgot password" links until the new one is confirmed, and an email warns it of the request. The warning leaves first: if it cannot, the change is refused. It does not quote the new address, which whoever asked for the change chose.
- *Changing or resetting the password cancels it*, so an owner who takes the account back does not lose it a moment later. These transactions start by locking the user's row, so a request begun before the password changed cannot slip in after it. The limit: once an intruder who knows the password has confirmed their own address, the owner can no longer undo it alone.
- *The new address is not reserved.* It is checked at the request (409) and again at the confirmation, where the database's unique constraint decides. Asking for the link again once another account took it cancels the change (409).
- *If the link cannot be sent, nothing changes* (503): a previous request stays as it was, and an attempt that sent nothing does not count in the hourly limit.
- *An address never confirmed is replaced at once*, without a warning: it may be mistyped, and belong to a stranger.

Someone can sign up with an address that is not theirs. The email then says to ignore it, and the real owner can take the account over at any time with "Forgot your password?", which closes the sessions already open. Signing up never fails because of the email; past ten sign-ups an hour from one IP, the welcome email is skipped, so that creating accounts cannot use up the day's emails.

**Invitations.** The link holds a random token kept as a hash, after the `#`, like the others, and is valid for 7 days.

- *Nobody learns who has an account.* An invitation waits in the same way whether or not the address has one, and sending it never looks for an account.
- *The email cannot carry a message.* It quotes the owner's confirmed address, but neither their name nor the board's title, which are free text; the title shows on the link's page. For the same reason, an address that is valid but reads like a text (`"any text"@domain`) is replaced by "Someone".
- *It cannot be used to send spam.* Twenty invitation emails a day per account, ten of them at most to one address, counted in memory; and twenty people per board, invitations included.
- *An address must be proven.* The link proves it, so joining with it also confirms the account's address, which must be the one invited. Without the link, invitations show only to an account whose address is already confirmed: signing up with someone else's address opens nothing.
- *It can be used again, by the same person.* Once accepted, the invitation is kept, tied to the editor: a second click leads to the board. It is deleted with them when they leave or are removed, along with any other invitation waiting for their address, so an old link never brings anyone back.

The API writes its emails in the language of the `Accept-Language` header, which the front end sets to the one it shows. A header rather than a field: the front end deploys first, and the API still online would refuse a field it does not know.

**A form sent too early.** On a slow network, the pages with a password show before their scripts run, and a browser that sends a form by itself puts its fields, password included, in the address (so in the history and the server logs). Their button therefore stays disabled until the scripts run, which also blocks the Enter key, and the forms are declared as `post`, which never uses the address. What was typed in the meantime is kept.

**Sign-in limit.** Failed sign-ins are counted per pair of IP address and email: an IP alone would block everyone behind the same relay, and an email alone would let anyone lock someone else out. Only failures count, and a success resets the count; resetting a forgotten password resets it on every IP. Attempts still being checked count as failures until they end, so that sending many at once gives no more than five guesses. An IPv6 address counts as its /64 network, which one subscriber holds whole. Changing the email or the password shares the same count, otherwise an open session would give more guesses at the same password. The counters live in memory, which is enough for the single API instance.

**Knowing the client's IP.** On Vercel, every request reaches the API from Vercel's servers, so the API cannot see the visitor's address itself. The front end's relay therefore sends the visitor's IP in a header, along with a secret shared by both sides (`RELAY_SECRET`) in another; the API believes that IP only when the secret matches (compared in constant time), and removes both headers before anything else reads them. The API also trusts exactly one proxy in front of it (Railway's), never more: trusting more would let a client forge its address in `X-Forwarded-For`.

<p align="center">
  <img src="../.github/assets/diagrams/api-relay.svg" width="880" alt="Sign-in: the browser sends POST /api/auth/login to Next.js, which relays POST /auth/login with the client IP to the API; the API answers with the session cookie, which Next.js passes on as a first-party cookie. Every later request, such as GET /api/boards, goes the same way with the cookie.">
</p>

**Other measures**: CORS allows only the front end's origin; every environment variable is validated at startup, so a missing secret stops the API with a clear message; the Docker images contain neither npm nor the tools the app doesn't need.

## Front end

### Pages and sessions

| Address | Page |
| --- | --- |
| `/` | the landing page; a visitor already signed in goes to their boards |
| `/signup`, `/login` | create an account, sign in (`?next=` brings the user back to where they were going) |
| `/forgot-password`, `/reset-password` | ask for a link by email, choose a new password (`#token=`, from the email) |
| `/confirm-email` | confirm one's address (`#token=`, from the email), signed in or not |
| `/invitation` | join a board or decline (`#token=`, from the email), signed in or not |
| `/boards` | "My boards" (signed in) |
| `/tasks` | "My tasks": the cards to do on all boards (signed in); `?view=dated` or `?view=undated` shows only those with a date, or without |
| `/account` | "My account": name, email, password (signed in) |
| `/boards/<id>` | a board (signed in); `?card=<id>` opens a card on top of it |

The front end never reads the session token. Before a signed-in page, the relay only checks that the cookie is there and otherwise sends the visitor to `/login`; the API decides whether it is still valid, and any "not signed in" answer clears the local data and goes to `/login` too. The `next` address is followed only when it stays on this site.

**An invitation answered before signing in.** Its page sends the guest to sign in or sign up, then must find the invitation again. Neither the token nor the address invited may go in `?next=`, which servers log: they are kept in the tab's session storage, `next` says only `/invitation`, and they are erased once the invitation is answered or over. Until then, "My boards" shows that invitation too, even though the address is not confirmed: holding the link proves that the email was read. Another tab, such as the one opened to reset a password, starts again from the email.

### Talking to the API

Every call goes through one function (`apiFetch()`) to `/api/*` on the same site. The relay forwards it to the API unchanged, adding the visitor's IP as described in [Security](#security). Errors come back as a typed error with the HTTP status; the interface turns that status into a translated message and never shows the API's own wording.

TanStack Query holds the data from the server. A request refused by the server (4xx) is not retried; a network or server failure is retried up to twice.

### Changes shown immediately

Changes made in one click ([listed in the PRD](PRD.md#errors-and-network)) appear on screen at once, before the server answers. If the server refuses or cannot be reached, only what that change touched is put back, other changes are kept, and a message offers Retry. The changes are sent one at a time per board, moves in their own queue so a drop never waits behind something else, and the board reloads after the last one.

What the user types (titles, names, the description) waits for the server instead, so that a refusal can be shown in the form next to what was typed.

### Seeing what others change

An open board asks the API for its version, and loads again only if the one shown is behind. It asks every 5 seconds while someone else is on the board, or invited to it, and the tab is visible; and, for any board, when it opens and when its tab is shown again. The version is a single number, so a check costs next to nothing.

- *Regular checks rather than a permanent connection.* Changes show within about 5 seconds, which is enough for a board, without a connection to keep alive between the browser, Vercel and Railway.
- *Nothing moves under the user's hands.* The board is not loaded again while a change is being saved or something is dragged, and an answer that arrives during one is dropped; the checks go on until the board has caught up. A text being typed stays as it is, and leaving a field without changing it sends nothing, even if someone else changed the text meanwhile. A card taken off the board while its description is being written stays open until the text is saved or given up.
- *The share window follows too*: the members come with the board, and the owner's list of invitations is loaded again at each new version, which any answer raises.
- *Losing access* (removed, or the board deleted) replaces the board with "This board is no longer available" at the next check, and the board leaves the sidebar.
- *"My boards" follows too*, more slowly: while it is shown and the tab is visible, the boards and the invitations received are loaded again every 30 seconds. An invitation is rare, and its email already tells.
- *"My tasks"*, the page and its number in the sidebar, is loaded again after every change saved in this browser, whatever it is: a date, a move, a list's status or a deleted board can all change it. What others change shows within 30 seconds on the page; elsewhere, the number catches up at the next change, or when the tab is shown again.
- *A check that fails says nothing*: the "Connection lost" notice already does.

The limit: when two people edit the same description at once, the last one saved wins.

### Network

Changes are sent even offline: they fail at once, with a Retry message, rather than waiting unseen. The app considers the connection lost when the browser says it is offline **or** when a request gets no answer at all, because a phone whose Wi-Fi drops can stay "online" on mobile data while the server is out of reach. It then checks every 5 seconds until the server answers again.

### Rich text without the editor

Cards show their description with a small renderer written for Kanbase, which draws the stored document directly. The Tiptap editor itself is loaded only when someone edits a description, which keeps the board page lighter (about 185 kB of compressed JavaScript instead of 307). Any formatting added to the editor must be added to the renderer and to the API's check as well.

### Styling and themes

Tailwind 4 is configured from the design system's tokens (colors, radii, fonts), so no color or size is written by hand in a component (see [DESIGN.md](DESIGN.md#in-the-code)). shadcn/ui provides the complex interactive components (dialogs, menus, popovers, toasts), restyled; simple ones are written by hand. Icons come from Lucide, the font is Plus Jakarta Sans.

The theme (light, dark, or following the system) is stored in the browser and applied by a small script before the first paint, so the page never flashes in the wrong theme.

### Languages

The language comes from a cookie, then from the browser's preference, then defaults to English; pages are rendered per request in that language. Both languages are loaded in the browser, so switching changes every text at once without a page load. The texts live in one French and one English file; a test checks that both have the same keys, and a misspelled key fails the type check. Dates are formatted in the Paris time zone on the server and in the browser alike, so both render the same text.

## Testing

Every behavior is developed test first (TDD): a failing test, for the right reason, then the code that makes it pass.

The aim is a suite that can be trusted, not a large one. Each test checks something a user or a caller can observe, at the lowest level that can show it, and is written only if that behavior is not already covered. Business rules, security, access and data integrity come first; purely visual rendering is left out. When a feature changes, its existing tests are reviewed first, and obsolete ones are updated or removed.

| Level | Tools | What it covers |
| --- | --- | --- |
| API unit tests | Vitest | Pure logic: positions, rich-text rules, request counters, sending emails. |
| API end-to-end | Vitest + Supertest on a real PostgreSQL | Every route over HTTP, on a dedicated test database. The database is never mocked: tests go through the same code as production. Each business route is tested for the people it must refuse: a stranger gets 404 and the resource stays intact, an editor can do what their role allows and no more, and someone removed from a board becomes a stranger again. |
| Front end | Vitest + Testing Library | Components and hooks, as a user would use them. |
| Whole app | Playwright | The built API and the built front end, on their own database and ports, driven like a real browser: keyboard, drag and drop, errors. A small local server stands in for Resend and keeps the emails, so tests can follow their links; no test sends a real one. |

Test databases must have a name ending in `_test`; the setup refuses any other, since tests empty the tables.

## Deployment

| Part | Host | Notes |
| --- | --- | --- |
| Front end | Vercel | Root directory `apps/web`; installs from the repository root so it can build `packages/shared`. |
| API | Railway | The `runtime` Docker image; health check on `/health`. |
| Database | Railway PostgreSQL | Private network address. |

There is no custom domain yet: the front end relays API calls so the session cookie stays on its own domain. A domain can be added later without changing application code.

**Docker images.** `apps/api/Dockerfile` builds from the repository root (to include `packages/shared`) and produces two images: `runtime`, the API alone (about 340 MB, without the Prisma command-line tool), and `migrate`, which applies the migrations and exits. Both run with Node alone: npm, npx, corepack and yarn are removed, since security scans kept flagging them, and so is the linter, which neither image uses.

**Migrations.** Railway has no pre-deploy command, so the CI applies migrations to the production database on every push to `main`, once the quality, test and build jobs pass (the dependency audit and CodeQL are required to merge a pull request, but do not hold back the migration); Railway waits for a green CI before deploying. If a migration fails, nothing is deployed and the previous version stays online. Railway's health check calls `/health`, so a version that cannot reach the database is never put online. Railway's start command must stay the image's own: overriding it in Railway's settings would break the deploy.

**What triggers a deploy.** Railway rebuilds the API only when `apps/api`, `packages/` or the root package files change. Vercel deploys the front end on every push to `main` that touches it (`apps/web`, `packages/shared` or the lockfile), and does so first, before the CI has migrated the database. A data migration must take into account that the new front end may briefly run against the old schema.

**Configuration.**

| Where | Variables |
| --- | --- |
| Vercel | `API_URL` (the API's public Railway address), `RELAY_SECRET` |
| Railway | `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN` (the front end's address), `RELAY_SECRET` (same value as on Vercel), `RESEND_API_KEY` and `EMAIL_FROM` (the sender, such as `Kanbase <hello@the-domain>`) |
| GitHub, `production` environment | `PRODUCTION_DATABASE_URL`, used only by the migration job |

**Emails.** Resend only sends from a domain it has verified: add the domain in Resend, copy the SPF and DKIM records it gives into the domain's DNS, and add a DMARC record. Without the two email variables, the API still runs but refuses to send a reset link (503) and says so in its logs at startup. Links in emails lead to `CORS_ORIGIN`, to update if the front end's address changes.

Setting up the Vercel project, done once in its dashboard: root directory `apps/web` with "Include files outside the root directory" on; framework, install and build commands come from `apps/web/vercel.json`; Node.js 22.x.

## CI/CD

<p align="center">
  <img src="../.github/assets/diagrams/ci-cd.svg" width="880" alt="CI/CD: a pull request runs seven checks in parallel (quality, unit tests, API e2e tests with a schema check, web e2e tests, build with a Trivy image scan, dependency audit, CodeQL). Once reviewed and green, it is merged into main; the checks run again, the production database is migrated, then Railway deploys the API. Vercel deploys the front end on each push to main.">
</p>

Every change reaches `main` through a reviewed pull request whose checks are all green. `main` is protected: no direct push, no force push.

| Check | What it does |
| --- | --- |
| Quality | oxlint, Prettier and the type check on every package |
| Unit tests | Vitest on the API and the front end |
| API e2e tests | the API's end-to-end tests on a PostgreSQL service, then a check that the migrated database matches the schema exactly |
| Web e2e tests | builds everything, then runs Playwright against the built API and front end |
| Dependency audit | `npm audit` at the "high" level, development dependencies included |
| Build | builds every package and both Docker images, scanned by Trivy (fails on a fixable high or critical vulnerability) |
| CodeQL | security analysis of the code, in its own workflow |
| Migrate production database | on `main` only, after the quality, test and build jobs: applies the migrations to production |

Pull-request runs cancel each other when a newer commit arrives; runs on `main` never do. Dependabot security alerts and updates, secret scanning and push protection are enabled in the repository settings; there are no automatic convenience updates.

## How the project is built

Kanbase is also an exercise in AI-assisted development with Claude Code. The specification and design came first; then each feature went through its own branch and reviewed pull request, with a plan agreed before any code and tests written before the code. A person frames the work and reviews every change; the AI never merges. The conventions and decisions taken along the way are kept in [CLAUDE.md](../CLAUDE.md).
