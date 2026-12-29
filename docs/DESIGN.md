# Kanbase — Design system

Kanbase's interface is calm and neutral, set on a faint dot grid, so that the three colors of its logo can mark what matters. What you can handle (cards, tiles, buttons) is drawn as a solid block with a thick edge, like the slabs of the logo, and reacts when you point at it or press it.

This document describes **what the interface must be and how it behaves**, independently of how the app codes it. What the product does is in [PRD.md](PRD.md); how it is built is in [TECHNICAL.md](TECHNICAL.md).

The design was made before the front end, in Claude Design: a design system with a live preview of every component, and mockups of every screen in light and dark. They are where the look comes from (see [Visual references](#visual-references)); this document holds the rules and is the one kept up to date.

## Principles

- **The logo sets the identity.** The logo, "the pile", is three rounded slabs stacked in perspective (turquoise, red, orange), like work moving from list to list. The interface takes its relief and its colors from it, and nothing else competes with them.
- **Neutral surfaces, color with a purpose.** Backgrounds and text are neutral. Color marks the one main action, focus, movement, danger, or the color a user gave a board or list. It is never decoration.
- **What you handle is a block.** Cards, board tiles and the main buttons have a solid edge underneath. Cards and tiles lift when hovered; cards and buttons sink when pressed.
- **One main action per screen.** Exactly one button is filled with the brand color; the others are outlined or plain.
- **Say errors where their cause is.** A problem with what was typed stays in the form; a technical problem is a message at the bottom of the screen with Retry (see [Interaction rules](#interaction-rules)).
- **Two themes, one set of rules.** Light and dark follow the same rules; only the values of some colors change (see [Color](#color)).
- **Accessible by default.** Text meets a contrast of at least 4.5:1 in both themes, color never carries information on its own, and everything can be done from the keyboard.

## Color

Colors are design tokens: named values shared by the mockups and the app. This section gives each token's role; the values are in the app's token file (see [In the code](#in-the-code)).

**Neutrals**, which change value between light and dark:

| Token | Role |
| --- | --- |
| `paper` | page background |
| `column` | lists; hover background of plain buttons and menu items |
| `card` | cards, the card window, fields, menus, the sidebar |
| `ink` | text |
| `ink-muted` | secondary information; never a title or an action |
| `line`, `line-strong` | outlines; `line-strong` for fields and secondary buttons |

Thin relief outlines are derived from `ink` (13 % and 22 %), and a card's neutral edge from `ink` mixed with `column`.

**The logo's colors in the interface** are noticeably deeper than in the logo itself, so that white text stays readable on turquoise and orange stays visible on a light background. `brand`, `brand-hover`, `accent-orange` and `on-accent` keep the same value in both themes; `brand-text`, `due-soon`, `danger` and the priority colors are adjusted per theme to keep their contrast.

| Token | Role |
| --- | --- |
| `brand`, `brand-hover` | turquoise: the one main action of a screen (white text), the focus ring, checked boxes, the selected day |
| `brand-text` | turquoise text (links, a completed checklist count): darker in light, the logo's turquoise in dark |
| `accent-orange` | movement: the card or list being dragged and the place where it will land |
| `on-accent` | text on orange, dark in both themes |
| `due-soon` | the due date of a card due today or tomorrow, unless its list is done: the same orange as the "Medium" badge's text, kept apart so that one can change without the other |

Red is not an interface color: it appears only diluted, in the "High" priority badge.

**`danger`**: an overdue date (unless the card's list is done), deletion, errors. Never decoration, and not to be confused with the pale "High" priority badge.

**Board and list palette**: eight hues (turquoise, red, orange, violet, blue, green, pink, gray; their order and default rules are in the [PRD](PRD.md#product-rules)). Each exists in two strengths:

- **vivid** (`list-1` to `list-8`) for a list's slab; the first three are the logo's colors;
- **dark** (`board-1` to `board-8`) for a board's color everywhere it shows: its tile, its dot in the sidebar and its badge in the collapsed rail. White text stays readable on it (at least 4.6:1).

The user picks the color of every board and list. These hues carry no meaning ([PRD](PRD.md#product-rules)).

**Priorities**: three muted badges, red, amber and green, with the same lightness and saturation so that none shouts louder than the others, and hues kept apart from the logo's bright colors. Each has a very pale background and a deeper text of the same hue, at 5:1 in both themes (`priority-high-bg` / `priority-high-text`, and the same for `medium` and `low`). The label is always written, because red and green are hard to tell apart for many color-blind people.

## Typography, spacing and shape

- **One typeface, Plus Jakarta Sans** (weights 400 to 800), for the wordmark, titles and interface text.
- **Weights**: titles 700 to 800, body text 400, labels 600. The "Kanbase" wordmark is 800 with tight letter-spacing.
- **Sizes worth knowing**: a board's title on its page is 24 px / 800; a card's title in its window 22 px / 700; body text 14 px; labels and small text 12 px.
- **Spacing** is built on a 4 px base (`space-1` 4 px, `space-2` 8 px, `space-4` 16 px, `space-6` 24 px).
- **Radii are frank**: `radius-sm` 4 px, `radius-md` 8 px, `radius-lg` 12 px. Cards, lists and board tiles use `radius-lg`.
- **Outlines and edges rather than blurred shadows.**

## Relief and shadows

- **Relief.** Cards, board tiles, the primary and secondary buttons, and the avatar have a solid **edge** underneath: 3 px, or 1.5 to 2 px for small elements. A card's edge is neutral on purpose: a card changes lists, and while it is dragged (orange outline) or focused (turquoise ring) no other color mixes in. A board tile's edge takes the board's color.
- **Movement.** A card or a board tile lifts by 2 px on hover (its edge grows); a button only changes shade. Cards and buttons sink by 2 px when pressed. Cards and tiles move in 180 ms, buttons in 120 ms; these transitions are removed when the system asks for reduced motion.
- **Blurred shadows** only for what floats: the card window, dialogs, menus, panels, toasts; and a very light one under blocks in relief. Never a shadow or an edge on text, a field or a content block such as the sign-in card.

## Background: the dot grid

The work area of a page (the lists of a board, the grid of boards, behind the sign-in card and error pages) is `paper` covered by a grid of fine dots: 1 px, `ink` at 12 %, every 18 px. It is barely visible on purpose: it gives depth and lets the blocks in relief stand out.

The grid stays **under** lists and cards, which always have a solid background. **No text or control ever sits directly on the grid**: the sidebar is on `card` with a line on its right; a page's title and filters are on a plain `paper` band, separated from the work area by a line.

## Logo

The pile: three rounded slabs seen in perspective, stacked and slightly fanned, each with a darker edge. From bottom to top: turquoise `#1dbfd3`, red `#e24736`, orange `#ff9d1d`. The gaps between the slabs take the color of the background the logo sits on.

| Version | Use |
| --- | --- |
| Mark, light | on a light background (gaps in white) |
| Mark, dark | on a dark background (gaps in `#121214`) |
| Lockup, light and dark | the full logo: the mark followed by "Kanbase" in Plus Jakarta Sans 800, as outlines, so the font doesn't need to load. The mark is about 1.6 times the text's height. Use it wherever the font may not load: README, emails, images. |
| App icon | the pile on a dark rounded tile: app icon and favicon |

Readable down to 16 px. Never change the order or the colors of the slabs, and never add a shadow, an outline or a letter.

The logo's three colors are the brand's. The interface uses adjusted versions (`brand`, `accent-orange`, the priority colors) to keep its contrasts.

## Icons

Line icons (Lucide), 1.75 px stroke, rounded ends, 16 px (14 px in a card's details), in the color of the surrounding text. Icons are decorative: a button that carries one always has a text label or an accessible name.

## Interaction rules

**Saving.** The card window has no Save button: each field saves when you leave it (title, due date) or when you pick a value (priority, list, a checked box). Only the description, which is longer, has Save and Cancel.

**Where an error is said**, by its cause. The same failure is always shown in the same place, and a message never suggests that what was typed is wrong when it isn't.

- **What was typed** (checked by the app or refused by the server): in the form. Under the field concerned (empty, too short, email already used), or as a banner at the top of the form when it concerns the whole form (wrong email or password, too many attempts).
- **A technical problem** (no network, server down or answering unexpectedly): always a toast at the bottom left that names the action ("The list couldn't be renamed.") with Retry. Nothing else changes on the page: a form or dialog stays open with what was typed, a field keeps its text.

**Changes in one click show at once** and go back, with a toast, if they fail (see the [PRD](PRD.md#errors-and-network)). A toast never replaces a confirmation: nothing irreversible goes through it.

**Confirmations** come before what cannot be undone: deleting a card, a list with cards, or a board. The dialog names what will be lost, offers the alternative when there is one ("archive it instead"), and its button says exactly what it does ("Delete the card", never "OK"). The focus starts on Cancel, so a reflex Enter deletes nothing.

**Text in the interface.** Short sentences, concrete words, no superlatives. In French: formal "vous", actions in the infinitive ("Ajouter une carte"). In English: actions in the imperative ("Add a card"). Language names stay in their own language. Dates and numbers follow the chosen language ("2 déc." / "Dec 2").

**Keyboard and screen readers.** Every action has a keyboard path; focus is always visible (a 2 px `brand` ring), moves into a window when it opens and comes back to what opened it when it closes. Moves made by drag and drop are announced to screen readers ("List In progress dropped, position 3 of 3.").

## Components

Each component below has a live preview in the design system. Sizes are given when they matter for the layout.

### Actions and inputs

**Button.** 36 px high (28 px small, 40 px full-width for account forms), 14 px / 600 text, an optional 16 px icon before the label.

- **Primary**: filled with `brand`, white text, a 3 px darker edge. Only one per screen; on a board there is none, since the main action is adding a card in each list.
- **Secondary**: `card` background, `line-strong` outline, a neutral edge. Everyday actions such as Archives.
- **Plain** (ghost): no background or outline, muted text, `column` background on hover. Actions inside a list ("Add a card", the "…" menu).
- **Link**: `brand-text`, 13 px, underlined, 28 px high to stay easy to touch. The side action of a message, such as "Send the link again" in an information block.
- **Danger**: `danger` outline and text, for a button that asks for a deletion. **Danger, filled**: only the button that confirms a deletion in a confirmation dialog.
- **Icon only**: square, always with an accessible name.

Primary and secondary buttons have the same relief as cards; the others stay flat. A disabled button is faded. While sending, the button shows a spinner and a label in progress form ("Signing in…"). A link that looks like a button keeps behaving as a link.

**Field.** A text input with an optional icon on the left: `card` background, `line-strong` outline, 36 px high (40 px in account forms), focus ring around the whole field. It always has a label, visible or, for a search field whose icon and placeholder are enough, given to screen readers. A help message under the field (12 px, muted) can be replaced by an error message (600, `danger`, with an icon), and the field's outline turns `danger`. A clear button can sit on the right, as for removing a due date.

**Count.** How many things there are (a list's cards, the boards, the archived cards) is always a plain number next to its title or label: 14 px / 600, muted, with no block around it, which would look like a button. The one exception is the number of filters on, white on `brand`: it is a signal, not a count.

**Filter menu.** One "Filter" button on the board holds every filter but the search, so that a new one never widens the header. With filters on, its outline turns `brand-text`, it shows their number on `brand`, and a cross beside it clears them. It opens a 300 px panel that stays open while one chooses, several at once: the three priorities on one line, in their badge's colors, with an outline and a check once chosen; then, on a shared board, the people, four to a row, each an avatar over a first name ("Léa B." when two share it, the full name on hover), ringed in `brand-text` once chosen. "Me" comes first, then "Nobody", a dashed circle. Past two rows the people scroll, the third row cut to show it.

**Priority badge.** 20 px high, 12 px / 600, always with its label: High, Medium, Low. It sits above the card's title. A card without priority has no badge, and nothing replaces it.

**Avatar.** A person's initials in white on a circle of their color, one of the eight board colors. That color is drawn from the person's id: they have the same one everywhere, for everyone, and do not choose it. Two people may share a color; the initials tell them apart. The letters: first letter of the first name and of the last name ("Camille Martin" → "CM"; "Jean-Pierre" → "J"); without a name, the first letter of the email. 32 px (24 and 40 px variants). It is decorative: the button that carries it is named after the user. **Several people** overlap slightly, each ringed in `paper`: four at most, then "+2" on a `column` circle.

**Alert.** An error about a whole form, when it is what was typed that is refused (wrong email or password, too many attempts): a banner at the top of the form, `danger` at 10 % on `card`, a short sentence that says what happened and, if possible, what to do. A field's error goes under the field; a technical problem is never an alert but a toast.

**Information block.** Something to know before going on, inside a page or a window: `column` background, no outline, `radius-lg` corners, one short sentence, and on its left an icon in `brand-text` on a 30 px square of the same color (14 % on `card`), the only color of the block. When it waits for something, what it is about is in 600. Its actions, and those of the line above the pages ([confirming one's email](#pages)), are links: 13 px / 600, `brand-text`, underlined, parted by a dot. The useful step is elsewhere, in one's mailbox; buttons are for forms, headers and dialogs.

**Color picker.** Chooses a board's or a list's color among the eight, never a free color.

- For a **list**, "Color" in its "…" menu opens a step of the menu listing the eight hues, each with its slab and name, the current one checked. Choosing applies it at once and returns to the menu.
- For a **board**, the New board and Edit board dialogs show eight 32 px swatches in the dark strength, working as radio buttons named after their hue; the chosen one has a white check mark and an `ink` ring. New board pre-selects the color after the last board's.

### The board

**List.** A column of the board: `column` background, thin outline, 288 px wide, `radius-lg` corners, on the dot grid.

- **Header**: a band in the list's color, from edge to edge, the same as on the board tiles (mixed with `card`, fine diagonal hatching); below it the background stays neutral, so the cards stand out. It holds a chevron that collapses the list, a slab in the list's color (16 × 12 px, the middle slab of the logo seen in perspective, its thick edge the same color darkened by about a quarter), the title (800), the number of cards shown as a plain muted number, and a "…" menu: Rename…, Color, Status, Move left, Move right, Delete list.
- **Cards** stacked 8 px apart. A long list scrolls on its own; its header and "Add a card" stay visible, and a card just added is scrolled into view.
- **Status**, in the "…" menu, says whether the list's cards are finished: "Not done" or "Done". Like Color, the line shows the current value and opens a step of the menu with the two choices, the current one checked; choosing applies it at once and returns to the menu. Nothing marks a done list on the board; only its cards' dates change.
- **Empty**, a list shows a dashed area, tinted with its color: "Drop a card here".
- **Add a card** at the bottom; on hover, a `card` background whatever the list's color.
- **New list**: after the last list, a dashed column holding "Add a list".
- **Collapsed**, a list becomes a 44 px strip as tall as the board: chevron, slab and count on the colored band, then the title written down the strip. The whole strip opens it again.
- **Dragging a list** (by its header): the lifted list gets a 2 px orange outline, lifts by 6 px and tilts by 1.5°; its place is a dashed orange column, and the other lists make room. Escape cancels. "Move left / right" in the menu does the same from the keyboard, keeps the menu open to move again, and is grayed out at the ends.

**Adding in place.** "Add a card" turns into a card-shaped text area with "Add card" and a close button; "Add a list" turns the dashed column into a field "List name". Enter adds and keeps the field open for the next one; Escape or the close button closes it, and a click elsewhere closes it only if it is empty. The button is disabled while the field is empty. While sending, the button shows a spinner and the field is read-only; on a technical failure, a toast, and the text stays. Only one such field is open on a board.

**Card.** A card in a list, which opens the card window. `card` background, thin outline, `radius-lg` corners, a neutral 3 px edge and a very light shadow; it lifts on hover and sinks when pressed.

Everything has its place, the same on every card, so that a list can be scanned: the priority, the title, then one line of details.

- **Priority**: its badge, above the title. Screen readers hear the title first.
- **Title**: at most two lines, then cut; whole while searching, since the match may be in what was cut.
- **Details**, in this order and only when they exist: the due date with a calendar icon ("Dec 24"), "Today" or "Tomorrow" in `due-soon` when it is that close, or, once passed, in `danger` with a clock (screen readers also hear "Overdue"); in a list that is done, always the plain date with the calendar icon, in muted gray; the year only on a date of another year more than six months away; the checklist progress, a small ring that fills, then a check on `brand` once complete, with its count ("3/5"); an icon when the card has a description.
- **Who it is assigned to**, on a shared board only: their avatars (24 px, ringed in `card`) at the right end of the details. Without a date or a checklist there is no details line: they go at the end of the title, with the description's icon. Two at most, then "+2"; screen readers get every name. When the details already fill the line, the avatars go below it.
- **Filter match**: when the searched text is in the description, two lines of it show under the title, starting a few words before the match, highlighted in a light orange.
- **Dragging**: the lifted card gets a 2 px orange outline, lifts by 5 px, tilts by 2° and casts a wider shadow; its landing place is a dashed orange outline the size of the card. From the keyboard: Space to pick up, arrows to move, Space to drop, Escape to cancel.
- Archived cards are never in a list: they are in the board's Archives.

**Board tile.** A board on "My boards", in a grid of columns at least 256 px wide, on the dot grid.

- **Colored band**: the top of the tile is the board's color mixed with `card` (16 % in light, 26 % in dark), with fine diagonal hatching. **The title sits in it** (16 px / 700), at least 44 px high, growing if the title takes two lines.
- **Below**, the description (13 px, `ink`, two lines at most, room for two in any case): what the user wrote comes first and stands out. Without one, "No description", smaller (12 px), muted and in italics, so it does not read as one.
- **The foot**, parted by a thin line from edge to edge, holds on one line what the app adds, 12 px and muted: the creation date ("Created on Nov 12, 2026"), or "Shared by Léa Bernard" instead on someone else's board; on the right of a shared board, its members' avatars (24 px, ringed in `card`).
- **The same shape for every tile**, whatever it holds: only a title on two lines makes a row taller.
- **The whole tile** opens the board. A "…" button in the band's corner opens Edit… and Delete, or Leave the board on someone else's.
- **Relief**: `radius-lg` corners and a 3 px edge in the board's color; the tile lifts on hover.
- **No icon** ([why, in the PRD](PRD.md#boards)).

Above the grid, the page title is followed by the number of boards, a plain muted number ("1 of 24" while searching). From the first board on, a search field and a sort menu sit between the title and "New board". A search with no result replaces the grid with a message naming what was searched and a "Clear search" button.

**Invitations received** sit above the grid, in one `card` row whose height does not change with their number, so the boards stay in view.

- **One**: an envelope, the board's title (700) and who invites, then "Decline" (plain) and "Join" (primary), which go under the text on a phone. Joining opens the board.
- **Several**: "5 invitations waiting", the first two boards' names and how many others, and "View" (primary), which opens a dialog (560 px). It lists them on rows parted by a thin line, each with the envelope (not on a phone), and small "Decline" and "Join" buttons, under the text on a phone; past the height of the window the list scrolls, "Close" stays. Joining does not leave the dialog, so the next one can be answered: the envelope becomes a check, and the row says "Joined", with "Open".

These buttons are the exception to the single primary button: each answers its own invitation. A declined one goes at once, and the dialog closes after the last.

**A board's header.** The title and its "…" menu, with the members' avatars and "Share" at the end of the same line; under them the description, with the search, the filter menu and Archives on its right on a wide window, below it otherwise. The description takes two lines at most, so that a long one does not push the lists down: its second line then fades into "Show more" (600, `ink`), which shows it in full, ended by "Show less". Without one, "No description", as on the board's tile, but the size of a description (14 px, muted, in italics). An editor sees "Members", with another icon, since they cannot invite. The avatars show from two people on, and also open the window. On a phone they are hidden and the button keeps only its icon.

**Sidebar.** The app's navigation, left of every signed-in page: 256 px wide, the window's height, `card` background, a line on its right.

- **Top**: the full logo (a link to "My boards") and a button to collapse the sidebar.
- **"My boards"** with the number of boards, then **"My tasks"** (a checklist) with the number of tasks, or no number when there are none.
- **"Boards"**, a small muted heading (13 px), with a search button (which turns the heading into a search field filtering on titles) and "+" for a new board.
- **The boards**, in the order chosen on "My boards": a 10 px dot in the board's color, then the name on one line, cut if needed, and a people icon at the end if the board is shared. The dots sit under the "My boards" icon, so all the names line up; the counter and the people icons end on the same line as the icons of the buttons, on the right.
- **One row shape** for "My boards", "My tasks" and every board: 36 px high, `radius-md` corners, muted text. On hover, a light background. The page shown has the `column` background and bold text, and the open board's dot is ringed in `ink`, like its badge in the rail.
- **Bottom**: the account (avatar, name, the email below it, small and muted, and a chevron), which opens the account menu upwards.

**Collapsed, the sidebar becomes a 64 px rail**: the logo, the expand button, "My boards", "My tasks", "+", then one 36 px badge per board, in the board's color with its two initials in white (the first letters of the first two words, skipping small words such as "de" or "of"; a single word gives its first two letters), the open board ringed in `ink`, and the avatar at the bottom. Every item without text has a tooltip on its right, on hover and on keyboard focus: the board's full name, or the action. The badges are not board icons: only a color and an abbreviation. The sidebar slides between its two widths in 200 ms.

**On a phone**, a thin bar with a menu button and the logo replaces the sidebar; the menu button opens it as a panel sliding from the left (at most 304 px and 86 % of the screen), over a dimmed background.

### The card window

**Card window (modal).** Opens over the board on a dimmed background: `card` background, 800 px wide at most, 56 px from the top, scrolling with the page if it is taller.

- **Header**: the list the card is in ("In list **In progress**", with its slab), then the title, editable in place (22 px / 700, `column` background on hover), and a close button.
- **Body**, in two columns that stack when space runs out: the description and the checklist on the left; on the right (208 px), Assigned to (on a shared board only), Priority, Due date, List, then, under a line, Archive and Delete, kept 16 px apart so a thumb aimed at one doesn't hit the other.
- **An archived card** shows a notice under the header with Restore, and Archive becomes Restore. It stays editable: archiving takes a card off the board, it doesn't freeze it.
- **Behavior**: when it opens, the focus goes to the window itself, which announces the card's title, without opening a field or a phone keyboard; Tab reaches the title. The focus stays inside; Escape or a click on the background closes it, and the focus returns to the card.

**Description.** A card's description, in rich text.

- **Shown** formatted: paragraphs, headings, lists, quotes, links in `brand-text`, code on `column`; an Edit button in the section's header.
- **Editing** in a single, visual mode: what you see is what will show. A toolbar offers bold, italic, strikethrough | heading, bulleted list, numbered list, quote | code, link, each button showing when its style applies to the selection. Shortcuts: Ctrl/Cmd + B, I, K; typing "- ", "1. " or "### " at the start of a line makes a list or a heading. A link opens a small box under the tool; Enter applies it, an empty address removes it, `https://` is added when no protocol is typed.
- **Save** and Cancel under the editor, with the hint "Ctrl + Enter to save · 10,000 characters max". Escape cancels without closing the window. Emptying the text and saving clears the description; saving unchanged sends nothing.
- **Empty**: a clickable `column` area, "Add a description…".

**Checklist.** A section of the window: the title "Checklist" with its count ("2/5"), the items, then "Add an item", which opens a field that stays open after each Enter. A new item is unchecked and goes at the end.

- **Box**: a real checkbox, 18 px; checked, filled with `brand` with a white check mark. It changes at once, and goes back with a toast if saving fails.
- **Item**: 36 px high, `column` background on hover; done items are muted and struck through. Clicking the text turns it into a field: Enter or leaving saves, Escape cancels.
- **Actions**, always visible as 36 px buttons (a phone has no hover to reveal them): a handle to reorder (drag, or Alt + arrows from the keyboard, the focus staying on the handle) and a bin that deletes without confirmation. Each is named after its item.
- No progress bar: the count is enough.

**Calendar.** Picks a card's due date, in a popover under the Due date field. The month and the year are each a menu, to jump far at once; previous and next month buttons; a grid of 32 px days, today in bold `brand-text`, the chosen day filled with `brand`. Names of months and days, and the first day of the week, follow the app's language (Monday in French, Sunday in English). Choosing a day saves it and closes the calendar; the clear button removes the date without opening it. Keyboard: arrows by day or week, Page Up / Down by month, Home / End of the week, Enter to choose, Escape to close.

**Menu and select.** A select is a button the width of its container (36 px, `card` background, `line-strong` outline) showing the value and an arrow; it opens a menu just below. A menu is a `card` surface with a thin outline and a light shadow, 32 px items, the chosen option checked on the right, groups separated by a line, and deletion items in `danger`.

- **Assigned to**: the people on the board with their avatar, "Me" first. Several can be checked, so the menu stays open. The closed select shows the avatars, or "Nobody", muted.
- **Priority**: "None" first, then High, Medium, Low with their badges. Without a priority, the closed select reads "No priority", muted.
- **List**, in three steps within the same menu, to stay short with many boards: this board's lists, then "Other board…" (a search and the other boards, newest first), then that board's lists. Moving to another board closes the window and a message says where the card went.
- **Account menu**, three groups separated by a line: "My account", which opens the page; the preferences, "Theme" and "Language"; "Sign out". Each line starts with an icon. The two preferences look alike: their current value on the right, muted, and an arrow opening a step that lists the choices (Light, Dark, System; Français and English, each with its flag, France or United Kingdom, and its name always written). A choice applies at once and returns to the menu, already changed. The name and email are not repeated: they are on the button that opens the menu.
- **Keyboard**: arrows to move, Enter to choose or open the next step, Backspace or Left to go back a step, Escape to close and return the focus to the button.

### Dialogs, panels and messages

**Dialog.** A small window (420 px) for confirmations and short forms, with the same background, outline and shadow as the card window.

- **Confirmation**: the question ("Delete the card?"), what will be lost and the alternative if there is one, then Cancel and a filled danger button with a precise label. Deleting a list states the exact number of cards, archived ones included ("Its 3 cards, 1 of them archived, will be deleted for good, with their checklists."). Deleting a board names it and says that its lists and cards go with it.
- **With fields**: New board (title, description with a character counter, color, and a sentence saying it starts with three lists), Edit board (the same, prefilled, with Save), Rename list (one prefilled, selected field). Enter submits; an unchanged name closes without sending anything.
- **Share** (480 px): a field for an email with "Invite" beside it, the members (avatar, name, email, then "Owner" or a cross to remove them), and the invitations not answered, with a dashed circle in place of the avatar, the date they end or "Expired" in `danger`, "Resend" and a cross. After an invitation the field is empty and keeps the focus. An editor sees the members only, with "Leave the board" (danger). An address of one's own not confirmed yet: an information block takes the field's place.
- **Failure**: a refusal of what was typed shows under the field; a technical problem shows a toast above the dialog, which stays open with what was typed.

**Archives panel (drawer).** A panel sliding from the right over the whole height of the window, 400 px wide (full width on a phone), `card` background, with a shadow but **no dimmed background**, so the board stays visible and a restored card reappears in front of the user. It holds a title with the number of cards, a sentence explaining archives, a search on titles and descriptions, and the archived cards in the board's order, each with its priority, its original list, Restore and Delete. The whole row opens the card's window, over the panel. Empty: "No archived card" and how to archive. Escape, the close button or a click beside it closes the panel and returns the focus to the Archives button.

**Toast.** A short message floating above the page without blocking it: `ink` background, `paper` text (inverted, so it reads on any background), 520 px wide at most.

- **A change that failed** (bottom left): names the action ("The card couldn't be moved."), with Retry and Close; stays until acted on.
- **A technical failure of an action that waits for the server**: the same, while the form or dialog stays open.
- **Offline** (top center): "Connection lost" for as long as it lasts, then "Back online" for 4 seconds.
- **Changes made by someone else** show on the board without a message, within about 5 seconds, and never while something is dragged or saved. They do not take the focus, replace a text being typed or have a screen reader repeat an earlier announcement. A card moved or deleted by someone else closes with a message, but only once a description being written in it is saved or canceled.
- **Information** (bottom left, no button, 4 seconds): something that happened out of view, such as "This card no longer exists." or "Card moved to Accounting 2026 · In progress".

A click in a toast never closes the window or panel behind it.

**Empty state.** What a page shows before it has content, such as "My boards" on the first visit: a centered `card` block (400 px at most) on the dot grid with the logo's mark, a title saying what to do ("Create your first board"), a sentence, and the page's main action.

**Error page.** A page that cannot be shown, next to the sidebar inside the app, alone elsewhere.

- **Not found** (404): a large "404" in `brand-text`, a title and a sentence ("This address leads to no page. The link may be wrong." or, for a board, "It may have been deleted, or the link is wrong."), and one button, back to my boards. Another user's board shows the same page: the app never says it exists.
- **No longer available**: a board that was open and is gone (deleted, or the person was removed from it) says so instead of "404", since their link was right: an icon, "This board is no longer available", a sentence naming the board, and back to my boards. Opened again later, its address shows "Not found".
- **Cannot load**: an icon instead of the code, a sentence by cause (no network: check your connection; server error: Kanbase isn't responding right now), Try again and My boards.

No technical detail on screen.

### Pages

**Sign-in and sign-up.** No navigation bar: one centered card (400 px; 440 px for sign-up) on the dot grid, holding the logo, the title ("Sign in", "Create an account") with a sentence, the fields, one full-width primary button, and under a line the link to the other page. Sign-up places first and last name side by side (stacked below 480 px). The password has an eye button to show it. Every field is set up for password managers. Fields are checked when left and on submit, and the focus goes to the first one in error; an email already used offers a link to sign in; "too many attempts" says how long to wait and disables the button until then. The button is also disabled, slightly faded, until the page is ready to send the form; what is typed in the meantime is kept.

**Forgotten password.** The same card. On the sign-in page, "Forgot your password?" (12 px / 600, `brand-text`) sits on the line of the password's label, on the right; with Tab, it comes after the field. Its page asks for the email only; once sent, the card changes its title ("Check your email") and its sentence, then shows the address alone in a `column` block, with "Edit" to correct a typo, and a line suggests the spam folder. The page opened from the email asks for the new password only, then says it is changed, with "Sign in" as the primary button. A link that no longer works shows no form: it says why, with "Ask for a new link" as the primary button. The email looks like the card, everything aligned left: the logo and the name, a short text, one button in `brand`.

**Confirming one's email.** The same card, which confirms by itself: "Confirming…", then the confirmed address and one primary button, "Open Kanbase". If the connection fails, the card says so, with "Try again". In the app, until the address is confirmed, one thin line, centered on a wide window (1280 px and up) and on the left otherwise (`card` background, 13 px, muted) sits above the page, beside the sidebar: an envelope in `brand-text`, what to do ("Open the link sent to … to confirm your address", the address in 600 `ink`), then "Send the link again" and "Change it" as links. When space runs out, the links go under the text. It cannot be closed, and "My account" shows it without "Change it".

**Invitation.** The same card: who invites, the board's title in a `column` block, then "Join" (primary) and "Decline" (plain). Signed out, it says which address to use and offers "Create an account" and "Sign in". With another account, it names both addresses and offers to switch. No longer valid, or declined: a sentence, and "Open Kanbase".

**My tasks.** Beside the sidebar, on plain `paper` rather than the dot grid, since the groups' names sit right on it. The header holds the title with the number of tasks, then three buttons, "All", "With a date" and "No date", each with its own number: the one chosen is on `column`, in `ink`. A task without a date is thus one click away, however many have one. The choice is in the page's address, so the Back button finds it again.

Below, up to six groups, 720 px wide at most: Overdue (its name in `danger`), Today, Tomorrow, Next 7 days, Later, No date, each with its number of tasks; an empty group does not show. A click on a group's name, after a chevron, folds it, and the browser remembers it: the cards slide shut or open in 200 ms, at once when the system asks for reduced motion. Under "No date", the list shows alone, since the button already names it. A card is drawn as on its board, with the same relief, one per line and clickable all over: its title in full, then its board (dot and name) and its list (slab and name) below; at the end, its date and its priority badge, one above the other on a phone. The date looks as it does on a board, and is left out under Today and Tomorrow, which already say it. With nothing to do, an empty state says what the page is for.

**My account.** Beside the sidebar, under a header with the title only: one `card` block with a thin outline, 640 px wide at most. The header, the margins and the left edge are those of "My boards", so nothing shifts from one page to the other. At the top, the avatar, the name and the email. Below, one line per thing to change, separated by a thin line: Name, Email, Password (as dots), each with its label on the left, its value and a small "Edit" button on the right. On a phone, the label goes above the value. A new email to confirm shows under the current one, in an information block: an envelope, the address in 600, a sentence asking to open the link sent there, then "Send the link again" and "Cancel".

"Edit" opens the form in the line, with "Cancel" and "Save", and puts the focus in its first field. One line is open at a time, so there is never more than one primary button. Cancel or Escape closes it and forgets the input; saving closes it and shows an information message at the bottom left; the focus then returns to "Edit". "Save" is disabled while the name or the email has not changed. Above the buttons of the password form, an information block says that the other devices will be signed out. A wrong current password shows under its field, which takes the focus. While a form is being sent, it can be neither edited nor closed; if sending fails, editing a field takes the Retry message away, since it would send the old input.

**Landing page.** The public page, before signing in. It fits on one screen: a bar (72 px, `card`) with the full logo, "Sign in" (plain) and "Create an account" (primary), the only account buttons on the page; the tagline (56 px / 800, its end in `brand-text`: "Know what's next, *at a glance.*") with a few sentences; a real screenshot of a board, in the page's theme and language, over a soft halo of the logo's three colors and fading out at the bottom; a footer with the logo, the year and links to the API documentation and the source code. This is one of the few places where the logo's colors leave the logo: the landing page is the identity. No dot grid behind the screenshot, which already has its own. Views of the app are real screenshots, never illustrations; no fake testimonials, no invented figures; only what exists is promised, and anything upcoming is marked "Soon". Below 960 px, margins shrink and the title drops to 38 px.

## Visual references

These live in Claude Design and need access to the project's Claude workspace.

- **Design system**, with a live preview of every component and the tokens: https://claude.ai/artifact/FTxaywsdMxKQ8bLCuuDMmc
- **Mockups** of every screen, in light and dark: https://claude.ai/artifact/8M3QBw6di4vRy13NvXpSdx

The design system in Claude keeps the visual foundations and a short sheet per component, which is what is needed to draw a mockup. **Neither follows every change to the app**: they are updated only when needed, for example to design a new screen, so some components and screens may look older than the app. This document is updated with each change and is the full reference: when they disagree, it wins.

## In the code

This is the only section about the code.

- **Tokens.** Their values are in `apps/web/src/styles/ds/kanbase-tokens.css`, which came from the design system and is now the reference. To change a value, change it there, for light and dark if it differs, and update this document if a role changes. The design system keeps the older values until someone updates it. Tests check that the radii match those given to Tailwind and that every color token is available to the app's styles.
- **Components.** Generic components, without business logic, are in `apps/web/src/components/ui/`; those that belong to one feature are in `apps/web/src/features/`. They take every color, radius and font from the tokens, and a test fails if a component writes a color value by hand.
