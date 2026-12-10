# Kanbase front end

The web app of [Kanbase](../../README.md). Next.js 16 (App Router), React 19, TanStack Query, next-intl, Tailwind 4 and shadcn/ui, styled with the Kanbase design system.

**Status**: the foundation is in place (Tailwind and shadcn/ui on the design system tokens, light and dark themes, French and English, API relay and client, tests), and so are sign-up, sign-in and sign-out, « My boards » (the account menu, the board grid; creating, editing, deleting, searching and sorting boards), the board page (lists and cards with a card filter; adding cards and lists; renaming, moving and deleting lists; drag and drop of cards and lists), and the card modal at the card's own address (title, priority, due date in a calendar, list or another board, archive, delete, a description in rich text, checklist, reordered by its handles). Next: archives.

## Pages

| Path           | Page                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------ |
| `/`            | temporary home page, replaced later by the landing page                                                      |
| `/signup`      | create an account (first name, last name, email, password)                                                   |
| `/login`       | sign in; `?next=/some/page` brings the user back there afterwards                                            |
| `/boards`      | needs a session. « My boards »: the user's boards (search, sort), « New board », and each board's « … » menu |
| `/boards/[id]` | needs a session. A board: its lists and cards, the card filter, its « … » menu and description               |

**Sessions**: the API sets an `httpOnly` cookie, so the front end never reads the token. `src/proxy.ts` sends a visitor without the cookie from `/boards…` to `/login?next=…`; it only checks that the cookie is there. The API checks that it is valid: any request answered 401 (expired session) clears the cache and goes to `/login?next=…` too, except on `/login` and `/signup`, where a 401 is a form error. Signing out reloads `/login`, even when the session had already expired. `/login` and `/signup` are never redirected by the proxy, so a stale cookie cannot cause a loop: they move on by themselves when `GET /auth/me` answers. Without the cookie they show the form at once and ask nothing; with it they show only the dot grid until the answer, so a signed-in user never sees the form flash. Likewise `/boards` and a board's page show nothing until the user is known. `next` is only followed when, resolved as the browser would, it stays on this site (`safeNext()`, `src/features/auth/redirect.ts`).

**My boards** (`src/features/boards/`): a header with the brand and the account menu (`src/features/account/`: name and email, theme, language, sign out), then the boards as tiles, newest first, or an invitation to create the first one. Each tile opens its board. « New board » opens a dialog: a title (100 characters) and an optional description (280, spaces at its ends not counted, as the API trims them); the board is created in the language shown, which names its three lists. The language is changed only in the account menu.

Each tile has a « … » menu on its cover: « Edit… » opens the same fields prefilled (an emptied description is cleared), « Delete » asks for confirmation, then waits for the API before the tile goes (a board already deleted in another tab counts as deleted). Above the grid, as soon as there is a board, a search field filters on the title and the description as one types, ignoring case and accents (the count then reads « 1 of 24 »; the text searched is marked in the titles and descriptions, as on the board page, and a description whose match comes past its first 60 characters starts a few words before it, after « … », so the two lines shown hold it: `excerpt()`), and a sort menu orders the tiles newest first (default), oldest first or by name in the language shown; the sort is kept in localStorage (`kanbase-boards-sort`). From 1024 px wide the header holds everything on one line; narrower, the search and the sort go under the title and « New board », on the whole width, and on a phone the sort shows only its icons.

**Board page** (`src/features/board/`): `GET /boards/:id` (query key `['boards', id]`, so whatever refreshes the boards refreshes it too). Under the header: « ← My boards », the title with the same « … » menu as the tiles (« Delete » goes back to `/boards`), and the description as plain text (nothing when there is none), changed only through « Edit… » in that menu. Then the lists as columns, in order, each with its slab in the list's stored colour (design system tokens `--list-1` to `--list-8`), which it keeps when it moves, its title and the number of cards shown. Archived cards are never shown nor counted. A card shows its title, then whatever it has (nothing more when it has none): priority, due date (« Overdue · Dec 2 » in red once the day is past, in Paris time, checked every minute on a page left open), checklist progress (« 2/5 », in the brand colour when done) and a sign of a description. A card is a link that opens its modal (below). The filter (title and description, ignoring case and accents; priority All / High / Medium / Low, a card without priority showing only under All) runs in the browser and is not kept: the counts then give the cards shown, and the text searched is marked in their titles (`Highlighted`, in a light accent orange; `highlights()`; a card found by its description alone shows no mark). A board that does not exist for the user, or a link whose id is no UUID, shows « Board not found »; a network or server failure offers « Try again ». Without network, the page says so from the first failure (the retries go on) or at once when the browser is offline, and loads by itself once back online. The browser tab shows the board's name: the page's `generateMetadata` asks the API for it server side, with the visitor's session cookie, and the root layout's title template adds « · Kanbase » (as do « My boards », sign-in and sign-up, whose tabs follow the language). Deleting a board marks its page stale without loading it again (it would answer 404 before the page leaves). From 1024 px the filters sit beside the title line, however long the description below; narrower, they come under it.

**Adding and changing lists**: « Add a card » at the bottom of each list and « Add a list » in the dashed column after them open a field in place (one at a time on the board). Enter adds (at the end), empties the field and keeps it open for the next one; Escape or ✕ closes it, and so does leaving it empty. Titles stay on one line (200 characters for a card, 100 for a list). The page waits for the API, then for the board to load again, before the card or list shows. A card added while a filter is on stays visible until the filter changes. Each list's « … » menu offers « Rename… » (a dialog, like « Edit… » for a board), « Colour » (a step of its own, like « Language » in the account menu: Back, then the 8 colours, the current one checked; choosing one saves it and the menu stays open), « Move left » / « Move right » (greyed at the ends, the menu stays open to move again and follows the list, which the board scrolls into sight on a phone, and screen readers hear the new place: « In progress, list 3 of 3 ») and « Delete list »: an empty list goes at once, one with cards asks first and gives their exact number, archived ones included.

**Drag and drop** (`board-dnd.tsx`, dnd-kit): a card moves within its list or to another one, a list moves by its header. The mouse starts a drag after 5 px (a click still opens the card or the menu), a touch screen after a 250 ms press and hold (the board still scrolls; no link menu opens on a card); from the keyboard a card is taken with Space, moved with the arrows (up and down in its list, left and right to the list beside) and dropped with Space, and lists move with their menu. Escape cancels. The lifted card or list follows the pointer in orange (tilted, upright with `prefers-reduced-motion`) and its place is dashed in orange; screen readers hear each step (« Card Quote: In progress, position 2 of 5. »). A drop shows at once, without waiting for the API (`useMoveCard()`, `useMoveList()`; the menu's « Move left / right » too): if the request fails, the card or list goes back to its place, other changes kept, and a toast offers Retry. Moves (checklist ones too) are sent one after the other, in order, and the board reloads after the last one. A drop in the same place sends nothing. Under a filter, a card goes right after the card shown above it (right before the one below at the top), whatever hidden or archived cards sit between (`cardDropPosition()`).

**Card modal** (`src/features/card/`): a card opens in a modal at its own address, `/boards/<id>?card=<cardId>` (`useOpenCard()`): Back closes it, a reload opens it again, the link can be shared. Closing goes back in the history only when the page opened the card itself; from a link it takes `?card` out of the address instead, so it never leaves the site. The card is read from the board already loaded, archived ones included. A link to a card that is not on the board (deleted, another board's) opens the board, cleans the address and says « This card no longer exists. » in a short information toast (`useNotice()`). The modal itself takes the focus as it opens (its name, the card's title, is read out; Tab reaches the title). Each field saves on its own and waits for the board to reload: the title (Enter or leaving the field; Escape puts it back), the priority (« None » first), the due date (the design system's calendar, `Calendar` on react-day-picker in a `Popover`, in the app's language, with a month and a year menu; a day is stored at noon UTC so it stays the same day from UTC-11 to UTC+11), the list (three steps in one menu: this board's lists, « Other board… » with a search, that board's lists; another board closes the modal and says where the card went), Archive / Restore, and Delete after a confirmation. A technical failure goes to a toast with Retry; the modal stays open. The main column holds the description and the checklist. The description is a rich text, the editor's own document (Tiptap JSON, `RichTextDoc` in `@kanbase/shared`), stored as is by the API: shown by `RichText` (`src/components/ui/rich-text/`, Tiptap's static renderer, no editor; links open in a new tab), edited by `RichTextEditor` after « Edit »: the text as it will show, a toolbar (bold, italic, strikethrough | heading, bulleted and numbered lists, quote | code, link), Ctrl/Cmd+B, I, K and `- `, `1. `, `### ` at the start of a line. The editor knows only what the API accepts (`richTextExtensions()`: no underline), and a test checks what it writes against the API's own rules (`richTextProblem()`, shared). Save or Ctrl/Cmd+Enter saves (an emptied text clears it; an untouched one sends nothing; over 10,000 characters of text, or a text the API refuses, is an error in the form); Cancel or Escape puts it back without closing the modal, and Escape in the link box closes only the box. Once saved, the description (like a checklist item renamed with Enter) gives the focus back to what opened it, unless the user has gone on to another field meanwhile (`focusStayed()`): taking it back would close that field. The card filter searches the description's plain text (`richTextPlainText()`). The checklist shows « 2/4 » once it has items. Ticking a box shows at once, without waiting for the reload, on the board's card too, and goes back with a toast if the request fails (as do the moves of drag and drop). An item's text turns into a field on click (Enter or leaving saves, Escape cancels); its bin shows on hover or focus and deletes without confirmation; « Add an item » opens a field that stays open after each Enter. Beside the bin, a handle moves the item: dragged (in place, outlined in orange), or Alt + Up / Down from the keyboard, the focus kept on the handle and the new place announced (« Quote: position 2 of 4 »); the move shows at once (`useMoveChecklistItem()`), and the next one starts from it.

**Colours**: lists and boards have a stored colour from the same palette of 8 (`COLORS` in `@kanbase/shared`), vivid for a list's slab (`--list-N`), dark for a board's tile (`--board-N`, through `--board-color`; `globals.css` derives the cover band and the tile's side from it). `colorHue()` (`src/lib/colors.ts`) maps a colour to its tokens. The « New board » and « Edit board » dialogs have a Colour field (`ColorSwatches`: real radio buttons over their swatches); « New board » offers the colour after the newest board's, the rule the API applies when none is sent. Boards have no icon.

**Forms** check the same rules as the API (names up to 50 characters, a valid email, a password of 8 to 128 characters) when a field is left and on submit, then focus the first field in error. The sign-in form only checks the password is filled in, so it gives no hint about the rules. Errors are shown in the user's words, never the API's, and where their cause is. What the user typed stays in the form: under the field, or as a banner for wrong email or password (401), email already used (409, with a link to sign in), too many attempts (429, with the wait in minutes and the button disabled until then). A technical failure (no network, server down) never blames the form: a toast at the bottom left names the action that failed (« The card couldn't be added. ») with Retry, and the form or dialog stays open with what was typed. This holds everywhere: sign-in, sign-up, board and list dialogs, the fields opened in place on the board.

## Getting started

The front end needs the API. From the repository root, start it first (see [apps/api/README.md](../api/README.md)), then:

```sh
npm run dev -w @kanbase/web     # http://localhost:3001
```

To try it on a phone on the same network, open `http://<this machine's IP>:3001`. `next dev` only serves its scripts to `localhost` and to the hosts listed in `allowedDevOrigins`; `next.config.ts` lists this machine's own name and network addresses, read at startup. Without them, the page would show but nothing on it would respond.

| Variable  | Default                 | Purpose                                                                                                         |
| --------- | ----------------------- | --------------------------------------------------------------------------------------------------------------- |
| `API_URL` | `http://localhost:3000` | where the `/api/*` relay sends requests. Server-side only, read at runtime; required in production (no default) |

To change it, copy `.env.example` to `.env.local`.

## How it talks to the API

<p align="center">
  <img src="../../docs/assets/diagrams/api-relay.svg" width="880" alt="Sign-in: the browser sends POST /api/auth/login to Next.js, which relays POST /auth/login with the client IP to the API; the API answers with the session cookie, which Next.js passes on as a first-party cookie. Every later request, such as GET /api/boards, goes the same way with the cookie.">
</p>

- **Always call the API with `apiFetch()`** (`src/lib/api.ts`). It calls `/api/*` on the same origin, sends and parses JSON, and throws an `ApiError` (`status`, the API's message or `Erreur <status>`, and `retryAfter` in seconds on a 429) on an error response. To show an error, `describeError()` (`src/lib/api-errors.ts`) turns it into a translated message key: the API's own text is for debugging only. `isTechnicalError()` tells a technical failure (network, 5xx) from a refusal (4xx): the first goes to `useFailureToast()` (`src/lib/use-failure-toast.tsx`), whose `fail(action, retry)` shows the toast (one per action, replaced if it fails again) and `clear(action)` removes it once the action works.
- **`src/proxy.ts`** guards the pages that need a session (see Pages above) and relays `/api/*` to `API_URL`, path and query unchanged. It reduces `X-Forwarded-For` to the client's address (`x-real-ip` from Vercel, otherwise the first one received), which the API's login rate limit counts on. This is only trustworthy behind Vercel, which overwrites these headers.
- **Data** goes through TanStack Query (`src/app/providers.tsx`): no retry on a 4xx error, up to two on a 5xx or network error.

## Styles and themes

- **Tailwind 4, driven by the design system tokens.** `src/styles/ds/kanbase-tokens.css` is an exact copy of the design system tokens and the only source of values: never edit it here, change the design system and copy it again. `src/app/globals.css` maps them into Tailwind's theme: the design system colours (`bg-paper`, `text-ink-muted`, `border-line`…), shadcn's names (`bg-background`, `text-primary`…), radii (`rounded-sm|md|lg` = 4, 8, 12 px) and the dot grid (`bg-dots`).
- **No hard-coded values**: colours, radii and fonts always come from these utilities. The design system's component sheets and the mockups are the visual reference.
- **Components** go in `src/components/ui/`, without business logic: `Button` (variants, sizes, `busy` state), `TextField`, `TextareaField` (with its counter), `PasswordField`, `Alert`, `Avatar`, `FailureToast` and `InfoToast` with their `Toaster` (Sonner, bottom left), `Calendar` (react-day-picker), `Highlighted` (a text with the query marked), `RichText` and `RichTextEditor` (Tiptap, with `EditorFrame` and the link box), and shadcn's `DropdownMenu`, `Dialog`, `Modal` (the card modal's shell) and `Popover`, restyled. Code that belongs to one feature (validation, queries, forms) goes in `src/features/<feature>/`. [shadcn/ui](https://ui.shadcn.com) (Radix) only for complex interactive ones (dialog, menus, popover, search, toasts), restyled to the design system: `npx shadcn@4.24.1 add <name>` in `apps/web`, then review what it wrote. Simple ones are written by hand with `cva` and `cn()` (`src/lib/utils.ts`). Icons: Lucide.
- Font: Plus Jakarta Sans, through `next/font`.
- Themes: light, dark or follow the system (default), stored in `localStorage` (`kanbase-theme`). An inline script sets `<html data-theme>` before the first paint, so there is no flash; `useTheme()` (`src/lib/use-theme.ts`) reads and changes the preference. Tailwind's `dark:` variant follows `data-theme`, never the system setting directly.

## Languages

The app is in French and English, with [next-intl](https://next-intl.dev) and no language in the URL.

- **Which language**: the `kanbase-locale` cookie if it holds `fr` or `en`, otherwise the browser's preference (`Accept-Language`), otherwise English (`src/i18n/locale.ts`, used by `src/i18n/request.ts` on each request). Pages are therefore rendered per request.
- **Texts** live in `messages/fr.json` and `messages/en.json`. A test checks that both have the same keys, and the keys are typed (`src/i18n/next-intl.d.ts`): a misspelled key fails the type check. No interface text is hard-coded; user content is never translated.
- **Instant switch**: `LocaleProvider` (`src/i18n/locale-provider.tsx`) keeps both languages in the browser. `useChangeLocale()` switches every client component at once, stores the cookie, updates `<html lang>`, then refreshes the server-rendered parts in the background. So text that must switch at once is rendered by client components (`useTranslations`); `getTranslations` on the server is for what can wait, such as metadata.
- **Dates** are formatted in the `Europe/Paris` time zone on the server and in the browser alike (`TIME_ZONE`), so both render the same text.
- **Adding a text**: add its key to both files, then use `t('key')`.

## Tests

| Command                | What runs                                                                        |
| ---------------------- | -------------------------------------------------------------------------------- |
| `npm test`             | unit and component tests (`src/**/*.test.ts(x)`), Vitest with Testing Library    |
| `npm run test:watch`   | the same, in watch mode                                                          |
| `npm run test:e2e:web` | Playwright, from the repository root after `npm run build`: the real API and app |

Playwright starts the built API on port 3100, with its own database (`kanbase_web_test`, migrated on startup), and the built front end on port 3101, so it never touches the development database or servers. It refuses a database whose name does not end with `_test`; set `E2E_DATABASE_URL` to use another server. First time: `npx playwright install chromium` in `apps/web`.

## Other scripts

Run in `apps/web`, or from the repository root with `-w @kanbase/web`.

| Command                           | Effect                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `npm run build`                   | production build                                                                                           |
| `npm run start`                   | runs the build on port 3001                                                                                |
| `npm run lint`                    | oxlint, with type-aware rules                                                                              |
| `npm run typecheck`               | `next typegen && tsc --noEmit` (route types such as `PageProps` come from Next, generated without a build) |
| `npm run format` / `format:check` | Prettier                                                                                                   |

## Layout

```
src/
  app/          pages (App Router), root layout, providers, globals.css (Tailwind theme)
  components/   the brand mark; ui/: UI components (shadcn/ui and hand-written)
  features/     code that belongs to one feature: auth/ (forms, validation, session, redirects),
                account/ (header, account menu), boards/ (My boards, tiles, board dialogs, search and sort),
                board/ (the board page: lists, cards, filter, adding, list menu, drag and drop),
                card/ (the card modal: its address, title, priority, due date, list, archive, delete, description, checklist)
  i18n/         language resolution, next-intl setup, LocaleProvider
  lib/          API client, relay helpers, environment, theme, cn()
  proxy.ts      the /api/* relay and the guard of signed-in pages
  styles/ds/    copy of the design system tokens
  test/         test helpers
e2e/            Playwright tests
messages/       French and English texts
public/         favicon, logo marks and lockups
```
