# Kanbase front end

The web app of [Kanbase](../../README.md): Next.js 16 (App Router), React 19, TanStack Query, next-intl, Tailwind 4 and shadcn/ui, styled with the Kanbase design system. Live at https://kanbase-five.vercel.app.

What each screen does is in the [product requirements](../../docs/PRD.md), how it looks and behaves in the [design system](../../docs/DESIGN.md), and how the front end is built (relay to the API, data, errors, languages, themes) in the [technical design](../../docs/TECHNICAL.md#front-end).

## Getting started

The front end needs the API. From the repository root, start it first (see [apps/api/README.md](../api/README.md)), then:

```sh
npm run dev -w @kanbase/web     # http://localhost:3001
```

To try it on a phone on the same network, open `http://<this machine's IP>:3001`. `next dev` only serves its scripts to `localhost` and to the hosts listed in `allowedDevOrigins`; `next.config.ts` lists this machine's own name and network addresses, read at startup. Without them, the page would show but nothing on it would respond.

| Variable       | Default                 | Purpose                                                                                                                                              |
| -------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `API_URL`      | `http://localhost:3000` | where the `/api/*` relay sends requests. Server-side only, read at runtime; required in production (no default)                                      |
| `RELAY_SECRET` |                         | the API's `RELAY_SECRET` (same value): the relay vouches with it for the visitor's IP. Server-side only; required on Vercel, optional in development |

To change them, copy `.env.example` to `.env.local`.

## Working on it

- **Calling the API**: always through `apiFetch()` (`src/lib/api.ts`), which calls `/api/*` on the same site and throws an `ApiError`.
- **Adding a text**: add its key to both `messages/fr.json` and `messages/en.json` (a test checks they match), then use `t('key')`. No interface text is written directly in a component.
- **Styles**: Tailwind utilities generated from the design system tokens, never a hard-coded color, radius or font. `src/styles/ds/kanbase-tokens.css` holds their values: change them there (see [DESIGN.md](../../docs/DESIGN.md#in-the-code)).
- **Components**: generic ones in `src/components/ui/`, the rest in `src/features/<feature>/`. shadcn/ui only for complex interactive components: `npx shadcn@4.24.1 add <name>`, then review and restyle what it wrote.

## Tests

| Command                | What runs                                                                        |
| ---------------------- | -------------------------------------------------------------------------------- |
| `npm test`             | unit and component tests (`src/**/*.test.ts(x)`), Vitest with Testing Library    |
| `npm run test:watch`   | the same, in watch mode                                                          |
| `npm run test:e2e:web` | Playwright, from the repository root after `npm run build`: the real API and app |

Playwright starts the built API on port 3100, with its own database (`kanbase_web_test`, migrated on startup), and the built front end on port 3101, with a small server on port 3102 that keeps the emails instead of sending them, so it never touches the development database or servers. It refuses a database whose name does not end with `_test`; set `E2E_DATABASE_URL` to use another server. First time: `npx playwright install chromium` in `apps/web`.

## Other scripts

Run in `apps/web`, or from the repository root with `-w @kanbase/web`.

| Command                           | Effect                                                                                                                                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`                   | production build                                                                                                                                                                                                  |
| `npm run start`                   | runs the build on port 3001                                                                                                                                                                                       |
| `npm run lint`                    | oxlint, with type-aware rules                                                                                                                                                                                     |
| `npm run typecheck`               | `next typegen && tsc --noEmit` (route types such as `PageProps` come from Next, generated without a build)                                                                                                        |
| `npm run format` / `format:check` | Prettier                                                                                                                                                                                                          |
| `npm run screenshots`             | after `npm run build`: rebuilds the landing page's board screenshots (French and English, light and dark) through the real API, on the test servers. Run it again whenever the board page or the sidebar changes. |

## Layout

```
src/
  app/          pages (App Router), root layout, providers, globals.css (Tailwind theme)
  components/   the brand mark; ui/: UI components (shadcn/ui and hand-written)
  features/     code that belongs to one feature: auth/ (forms, validation, session, redirects),
                account/ (account menu, the "My account" page), navigation/ (the sidebar, the phone's menu), boards/ (My boards, tiles, board dialogs, search and sort),
                due/ (the "Due soon" page: the cards due soon on all boards),
                board/ (the board page: lists, cards, filter, adding, list menu, drag and drop),
                card/ (the card modal: its address, title, priority, due date, list, archive, delete, description, checklist),
                sharing/ (the share window, leaving a board, invitations received, the page of an invitation's link),
                archives/ (a board's archived cards: search, open, restore, delete),
                landing/ (the landing page and its screenshots), errors/ and network/ (error pages, the offline notice)
  i18n/         language resolution, next-intl setup, LocaleProvider
  lib/          API client, relay helpers, environment, theme, cn()
  proxy.ts      the /api/* relay and the guard of signed-in pages
  styles/ds/    the design tokens (colors, spacing, radii)
  test/         test helpers
e2e/            Playwright tests
screenshots/    the script that makes the landing page's screenshots
messages/       French and English texts
public/         favicon, logo marks and lockups
```
