# Kanbase front end

The web app of [Kanbase](../../README.md). Next.js 16 (App Router), React 19, TanStack Query, styled with the Kanbase design system.

**Status**: the foundation is in place (styles, light and dark themes, API relay and client, tests). The pages come next: sign-in and sign-up, boards, the board page, the card modal, drag and drop, archives.

## Getting started

The front end needs the API. From the repository root, start it first (see [apps/api/README.md](../api/README.md)), then:

```sh
npm run dev -w @kanbase/web     # http://localhost:3001
```

| Variable  | Default                 | Purpose                                                                                                         |
| --------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `API_URL` | `http://localhost:3000` | where the `/api/*` relay sends requests. Server-side only, read at runtime; required in production (no default) |

To change it, copy `.env.example` to `.env.local`.

## How it talks to the API

```mermaid
sequenceDiagram
  participant B as Browser
  participant W as Next.js (src/proxy.ts)
  participant A as API

  B->>W: POST /api/auth/login (same origin)
  W->>A: POST /auth/login<br/>X-Forwarded-For: client IP
  A-->>W: 200 + Set-Cookie: access_token
  W-->>B: 200 + Set-Cookie (first-party cookie)
  B->>W: GET /api/boards (cookie sent by the browser)
  W->>A: GET /boards
  A-->>W: 200 boards
  W-->>B: 200 boards
```

- **Always call the API with `apiFetch()`** (`src/lib/api.ts`). It calls `/api/*` on the same origin, sends and parses JSON, and throws an `ApiError` (`status`, and the API's message or `Erreur <status>`) on an error response.
- **`src/proxy.ts`** relays `/api/*` to `API_URL`, path and query unchanged. It reduces `X-Forwarded-For` to the client's address (`x-real-ip` from Vercel, otherwise the first one received), which the API's login rate limit counts on. This is only trustworthy behind Vercel, which overwrites these headers.
- **Data** goes through TanStack Query (`src/app/providers.tsx`): no retry on a 4xx error, up to two on a 5xx or network error.

## Styles and themes

- `src/styles/ds/` holds exact copies of the design system's `kanbase-tokens.css` and `bundle.css` (`kb-*` classes). Never edit them here: change the design system, then copy them again. Adjustments go in `src/app/globals.css`.
- Font: Plus Jakarta Sans, through `next/font`.
- Themes: light, dark or follow the system (default), stored in `localStorage` (`kanbase-theme`). An inline script sets `<html data-theme>` before the first paint, so there is no flash; `useTheme()` (`src/lib/use-theme.ts`) reads and changes the preference.

## Tests

| Command                | What runs                                                                        |
| ---------------------- | -------------------------------------------------------------------------------- |
| `npm test`             | unit and component tests (`src/**/*.test.ts(x)`), Vitest with Testing Library    |
| `npm run test:watch`   | the same, in watch mode                                                          |
| `npm run test:e2e:web` | Playwright, from the repository root after `npm run build`: the real API and app |

Playwright starts the built API on port 3100, with its own database (`kanbase_web_test`, migrated on startup), and the built front end on port 3101, so it never touches the development database or servers. It refuses a database whose name does not end with `_test`; set `E2E_DATABASE_URL` to use another server. First time: `npx playwright install chromium` in `apps/web`.

## Other scripts

Run in `apps/web`, or from the repository root with `-w @kanbase/web`.

| Command                           | Effect                        |
| --------------------------------- | ----------------------------- |
| `npm run build`                   | production build              |
| `npm run start`                   | runs the build on port 3001   |
| `npm run lint`                    | oxlint, with type-aware rules |
| `npm run typecheck`               | `tsc --noEmit`                |
| `npm run format` / `format:check` | Prettier                      |

## Layout

```
src/
  app/          pages (App Router), root layout, providers, globals.css
  lib/          API client, relay helpers, environment, theme
  proxy.ts      the /api/* relay
  styles/ds/    copies of the design system styles
  test/         test helpers
e2e/            Playwright tests
public/         favicon and logos
```
