# Kanbase — Product requirements

Kanbase is a personal kanban board: boards, lists and cards that you move around, for someone organizing side projects or freelance work, alone or with a few people. It keeps the essentials of a kanban and leaves out the rest. The first version (the MVP) is finished and online.

This document says **what Kanbase does and why**. How it is built is in [TECHNICAL.md](TECHNICAL.md); how it looks and behaves on screen is in [DESIGN.md](DESIGN.md).

## Vision and goals

Kanbase is a simple kanban, built from start to finish with an AI coding assistant. The MVP was planned as two to three weeks of solo work.

The MVP has three goals:

1. **Be a tool worth using**: manage boards, lists and cards with drag and drop, without the clutter.
2. **Practice AI-assisted development end to end**: specification, design, code, tests and review, with the AI writing most of the code and a person framing and reviewing every step.
3. **Show clean, tested, deployed work**: Kanbase is a portfolio project, so its code, tests and documentation are part of the product.

## Who it is for

One person organizing their own projects, personal or freelance, who sometimes works on one with others: a client, a partner, a friend. Each account sees only its own boards and those it was invited to.

It is not a tool for managing teams: no organizations, no roles to configure, twenty people at most on a board. The interface never says that a board is "private" or "just for you", since any board can be shared.

## Scope

| In the MVP | Out of scope, for later |
| --- | --- |
| An account with first name, last name, email and password | Attachments and comments |
| Boards (title, description, color), lists and cards | Seeing others' cursors and typing live |
| Drag and drop of cards and lists | Notifications and email reminders |
| A simple checklist on each card | A timeline view |
| Due date and priority on cards | A native mobile app |
| Archiving cards; searching and sorting boards | A custom domain name |
| A web interface for computer and phone, in light, dark or system theme | |
| French and English | |
| A public landing page showing the app | |

Sharing boards came after the MVP (see [Sharing a board](#sharing-a-board)).

## Requirements

Each requirement below is written as a user story, followed by the details decided for it. All of them are built.

### Accounts

**I can create an account, sign in and sign out.**
Signing up asks for a first name, a last name, an email and a password. The initials of the name are used as the avatar. After signing up, the session is open and the user lands on their (empty) list of boards. A wrong email or password gives the same answer either way, so nobody can find out which emails have an account. Repeated failed sign-ins are blocked for a while (see [Product rules](#product-rules)).

**I confirm my email address.**
Signing up opens the app at once, and an email welcomes the user with a link to confirm their address, valid for 24 hours. In the meantime, only inviting people to a board has to wait: a strip above the pages names the address to confirm, with "Send the link again" and "Change it", and goes once it is done. Clicking the link is enough, on any device, signed in or not: the page that opens says the address is confirmed, and still does when opened again later. A new link replaces the previous one. Resetting a forgotten password confirms the address too, since the link was read there. Accounts created before this existed see the strip as well.

**I can change my name, my email and my password.**
A "My account" page, opened from the account menu, shows the name, the email and the password, each with an "Edit" button that opens its own form. Changing the email or the password asks for the current password, so that a session left open is not enough to take over the account. A short message confirms each change, and the new name shows at once in the sidebar.

A new email takes effect once confirmed, by a link sent there and valid for 24 hours. Until then, the current one still signs in, and "My account" shows the new one with "Send the link again" and "Cancel". The current address is told of the request, with a way to reset the password if someone else made it: changing or resetting the password cancels the change. If another account takes the new address in the meantime, the link no longer works, and asking for another says why. An email never confirmed, perhaps mistyped at sign-up, is replaced at once.

Changing the password signs out the other devices, as the form says beforehand; the one in use stays signed in.

**I can get back in when I forget my password.**
"Forgot your password?", on the sign-in page, asks for an email and sends a link to choose a new password. The link works once, for one hour, and only the latest one sent works; changing the email or the password cancels it too. The message shown is the same whether the email has an account or not. The email is in the language of the page it was asked from. Once the new password is saved, every device is signed out and the user signs in with it, even if failed sign-ins had blocked them. A link that no longer works says so and offers a new one.

**I only ever see my own boards, and those shared with me.**
Any other board, list or card is treated exactly like one that doesn't exist: the app never reveals that it is there.

### Boards

**I see all my boards on one page, "My boards".**
Each board is a tile in its color, newest first. From the first board on, a search field filters the tiles by title and description as you type (ignoring case and accents), with the text found highlighted, and a sort menu orders them by newest, oldest or name. The sort choice is remembered on that device. There is no pagination: a tile is light, even with a few hundred boards. With no board yet, the page invites you to create the first one.

**I can create, edit and delete a board.**
A board has a title, an optional short description in plain text, and a color from the palette. A new board is offered the color after the one of the last board created. Title, description and color change only through "Edit…" in the board's "…" menu, from its tile or its page: there is one way to do it, not two. On the board's page, a long description is cut at two lines, with "Show more" to read the rest. Deleting a board asks for confirmation and removes everything in it, archived cards included. Boards have no icon (an icon picker was tried and dropped: most icons said nothing about the board).

**A new board starts with three lists, in my language**: "To do", "In progress", "Done", or "À faire", "En cours", "Terminé" in French. They are ordinary lists afterward: they keep their names if the language changes later, and can be renamed like any other.

### Sharing a board

**I can invite people to my board, by email.**
"Share", at the top of the board, opens a window with a field for an address, the members and the invitations not answered yet. Whoever is invited can change everything on the board, but not delete it, nor invite or remove others: those stay with its owner. An invitation is valid for 7 days. It can be sent again, which replaces the previous link, or canceled, in one click. Inviting asks for a confirmed address of one's own: until then, the window offers to send the link that confirms it.

**I can join a board I was invited to.**
The link in the email opens a page that names the board and who invites, with "Join" and "Decline". It works with or without an account: the page offers to create one or to sign in, with the address already filled in, then comes back to the invitation. Joining confirms the address, since the link was read there. Signed in with another account, the page says which one the invitation is for and offers to switch. A second click on the link, later, leads to the board; a link expired, canceled or declined says so.

Invitations also show at the top of "My boards", for an account whose address is confirmed: the email is not needed to answer. One that arrives while the page is open shows within 30 seconds, without reloading it. Joining a lone one opens its board. Several are summed up in one line, and answered one after the other in a window, without leaving it. Someone who signed up from the link and goes to their boards before joining finds it there too, in the same tab, without confirming anything first.

**I see who is on a board, and which boards are shared.**
The initials of the members sit at the top of a shared board; the window lists them with their name and address, the owner first. On "My boards", they sit at the foot of a shared board's tile, which also says who shares it when it is someone else's; the sidebar marks shared boards with an icon. What others change shows within a few seconds, without disturbing what one is doing.

**I can remove someone, or leave a board.**
The owner removes a member, after confirmation; an editor leaves from the window or from the board's "…" menu, where "Leave the board" takes the place of "Delete". What they created stays. They lose access at once (if the board is open, its page says that it is no longer available), and need a new invitation to come back.

### Navigation

**I go from board to board from a sidebar.**
A sidebar on the left of every signed-in page shows the logo, "My boards" with the number of boards, "My tasks" with their number, every board in the order chosen on "My boards" (each marked with its color, and an icon if it is shared), a search on board titles, a "+" to create a board, and the account menu at the bottom (my account, theme, language, sign out). It can be collapsed into a narrow rail showing each board as a colored badge with its initials, the full name in a tooltip. The choice to collapse is remembered on that device. On a phone, a menu button opens the sidebar as a panel.

### Lists

**I can add, rename, reorder and delete lists.**
A dashed column after the last list adds a list in place. A list is renamed in a small dialog, from its "…" menu. Lists are reordered by dragging their header, or with "Move left" / "Move right" in their menu, which works from the keyboard and on a touch screen. An empty list is deleted at once, unless cards were added to it elsewhere since the page loaded; a list with cards first asks for confirmation and gives the exact number of cards that will be lost, archived ones included.

**I can give a list a color.** Each list shows a small slab in its color (taken from the logo). The color is chosen in the list's menu and stays with the list when it moves.

**I can say that a list holds finished cards.** "Status" in the list's menu is "Not done" or "Done". A card dropped in a done list is finished, and open again once taken out: there is nothing to check on the card itself. The due dates of finished cards are no longer flagged as close or overdue. Several lists of a board can be done; a new board's last list is from the start, and any other new list is not. Renaming a list does not change its status.

**I can collapse a list** into a narrow vertical strip showing its color, its number of cards and its title, and open it again with a click. This is remembered in the browser, per board, rather than on the server: on a shared board, each person keeps their own view. A collapsed list can still be moved and still receives cards dropped on it.

### My tasks

**I see everything I have to do on all my boards, in one place.** "My tasks", under "My boards" in the sidebar, gathers the cards by day: overdue, today, tomorrow, the next 7 days, later, then those without a date. Each shows its title, its priority, its date, its board and its list, the most urgent first. A click opens the card on its board; the browser's Back button returns to the list. The number in the sidebar counts them all, and disappears when there are none.

**I can see only the tasks with a date, or only those without one**, so that the second do not get lost under the first. Each group can also be folded, which the browser remembers.

On a board I am alone on, every card is my task. On a shared board, only those assigned to me are: a card assigned to nobody is in nobody's tasks. Cards archived or in a done list are left out.

### Cards

**I can add a card with just a title, at the bottom of a list.**
A field opens in place; Enter adds the card and keeps the field open for the next one. Only one such field is open on a board at a time.

**I open a card to see and change everything about it.**
A card opens in a window over the board (a modal) with its own web address: the browser's Back button closes it, reloading the page opens it again, and the link can be shared. A link to a card that no longer exists opens the board and says so. In the modal you can change:

- the **title**;
- on a shared board, **who it is assigned to**: one or several of the people on it, whom anyone on the board can choose. Their initials show on the card. Someone who leaves the board is taken off its cards;
- the **priority**: high, medium, low, or none (the default);
- the **due date**, picked in a calendar; the card says "Today" or "Tomorrow" when it is that close, and shows it as overdue once the day has passed, unless its list is done;
- the **list**, including a list on another board;
- the **description**, as rich text (bold, italic, strikethrough, headings, lists, quotes, code, links). What you see while writing is what is saved;
- the **checklist**: add items, check them off, rename them, reorder them, delete them. Its progress shows as "2/4";
- **Archive** or **Delete** (after confirmation).

Each field saves on its own (see [saving in the design system](DESIGN.md#interaction-rules)).

**I move cards by drag and drop, within a list or to another one, and the order is kept.**
It works with a mouse, on a touch screen (press and hold) and from the keyboard. Under an active filter, a dropped card lands right after the card shown above it.

**I can archive a card, and find it again.**
Archiving takes a card off the board without deleting it. Each board has an Archives panel listing its archived cards, with a search. An archived card can still be opened and edited, restored to its place, or deleted for good after confirmation.

### Filtering cards

**I can filter a board's cards by text, by priority, or by who they are assigned to.**
The text is searched in card titles and descriptions, ignoring case and accents, and highlighted in the results; when the match is in the description, the relevant part of the description is shown under the title. Several priorities can be chosen; a card without one only appears when none is. On a shared board, several people can be chosen too, oneself first: the cards of any of them show, or those assigned to nobody. Text, priorities and people add up: a card must match all three. Each list's count then shows the cards displayed. The filters are cleared together, and are not kept when the page reloads. Archived cards are never shown on the board nor counted.

### Errors and network

**When something goes wrong, the app says what happened, where it makes sense.**

- **A problem with what I typed** (a field left empty, an email already used, a wrong password, too many attempts) is shown in the form.
- **A technical problem** (no network, server down) is never blamed on the form: a message names the action that failed and offers Retry, and what I typed is kept. Where each kind of message appears is set in the [design system](DESIGN.md#interaction-rules).
- **Changes made in one click** (moving, checking a box, priority, due date, archive, restore, list color and status, deleting a checklist item) show immediately. If the server refuses them, only that change is undone and a message offers Retry.
- **Offline**, changes fail at once rather than waiting silently, and a notice at the top says the connection is lost, then "Back online" when it returns.
- An address that leads nowhere shows a "Page not found" page; a page that cannot load offers to try again.

### Landing page

**I can discover Kanbase before creating an account.**
A public page that fits on one screen: a bar with "Sign in" and "Create an account", the tagline "Know what's next, at a glance.", a real screenshot of a board in the chosen theme and language, and a footer linking to the API documentation and the source code. No fake testimonials or invented figures.

## Product rules

These rules apply everywhere: in the interface, which checks them as you type, and on the server, which enforces them.

**Text lengths** (spaces at both ends are ignored and removed):

| Text | Maximum |
| --- | --- |
| First name, last name | 50 characters |
| Board title, list title | 100 characters |
| Card title | 200 characters |
| Board description (plain text) | 280 characters |
| Checklist item | 500 characters |
| Card description (rich text) | 10,000 characters of text |

**Passwords** are 8 to 128 characters long.

**Failed sign-ins**: five failed attempts within 15 minutes, for the same email from the same connection, block signing in for 15 minutes, and the form says how long to wait. Only failures count: a successful sign-in resets the count, so someone who signs in and out often is never blocked. A wrong current password on the "My account" page counts as a failed attempt too, in the same count.

**Forgotten passwords**: at most three emails an hour to the same address (past that, the message stays the same but nothing is sent), and ten requests an hour from the same connection (past that, the form says how long to wait).

**Confirmation links**: three an hour for each account, changes of email included; past that, the app says how long to wait. Past ten sign-ups an hour from the same connection, accounts are still created but the welcome email is not sent: the user can ask for it from the app.

**Sharing**: twenty people at most on a board, invitations not answered included. Twenty invitation emails a day for each account, ten of them at most to the same address (enough to share several boards with someone at once); past that, the form says how long to wait.

**Colors**: boards and lists take one of eight colors, always in this order: turquoise, red, orange, violet, blue, green, pink, gray. Free colors are not offered: these eight go together and stay readable in both themes. The colors carry no meaning: not priority, not lateness. Without a choice, a new board takes the color after the last board created, and a new list the color after the last list of its board; after gray comes turquoise again. A new board's three lists are turquoise, red and orange.

**Priority** is optional. A card has none by default, and then shows no badge. A priority is always written out ("High", "Medium", "Low"), never shown by color alone.

**Deleting** a board deletes its lists, cards and checklists; deleting a list deletes its cards. There is no recycle bin, which is why both ask for confirmation. Archiving is the way to put a card aside without losing it.

## Languages

Kanbase is available in **French and English**.

- **Which language**: until one is chosen in the account menu, the browser's preferred language (English if it asks for neither); afterward the chosen one, remembered on that device, on every page. Web addresses stay the same in both languages.
- **Switching** translates the whole app at once, without leaving the page.
- **What is translated**: every text of the interface, error messages, dates and numbers ("2 déc." / "Dec 2"). Language names stay in their own language ("Français", "English").
- **What is not**: what users type (titles, descriptions).
- **Tone**: see [text in the interface](DESIGN.md#interaction-rules) in the design system.

## Roadmap

### Done

- **API** online: accounts, boards, lists, cards (priority, due date, rich-text description, archiving, moving), checklists, sign-in limit, health check.
- **Design**: a design system and mockups of every screen, in light and dark.
- **Web app** online, built pull request by pull request:
  - foundation, themes, French and English (#19 to #22);
  - "My boards": create, edit, delete, search, sort (#24, #28);
  - board page: lists, cards, filters, adding cards and lists, list menu (#29 and following);
  - card modal at its own address, then rich-text description and checklist (#35, #36, #38, #39);
  - drag and drop, highlighted search (#40, #41);
  - archives (#43, #44);
  - errors and network: immediate changes, offline notice, error pages (#45);
  - landing page and production deployment (#47, #51, #53, #54, #57, #60);
  - sidebar and its rail (#55, #59, #61), collapsible lists (#49), board tiles and list slabs refined (#56, #58, #62), spacing (#46, #48, #50, #52);
  - "My account": change one's name, email and password (#75);
  - forgotten passwords: a link by email to choose a new one (#80), and the other devices signed out when the password changes (#81);
  - confirming one's email address, with a welcome email (#82), and a new email that takes effect once confirmed (#83);
  - sharing boards: access for several people (#89), invitations by email (#90), boards kept up to date (#91), then the screens (#92);
  - assigning a card to people on its board: the API (#98), then the screens (#99) and a filter by person (#100);
  - saying that a list holds finished cards: the API (#103), then the screens (#104);
  - "Due soon", the cards due soon on all boards: the API (#106), then the page (#107);
  - "My tasks" in its place, every card to do, with or without a date: the API (#110), then the page (#111).
- **Documentation**: product, technical and design documents in the repository (#63), with the mockups and the design system brought up to date with the app.
- **License**: the code is open source, under the MIT license.

There is no "confirm password" field at sign-up: the eye button already lets you check what you typed.

### Later

- Attachments
- "My tasks": an animation when a group is collapsed or opened
- API documentation: explain every route in Swagger (`/docs`), with what it expects, what it answers and its possible errors

## Open questions

- **Success metrics.** None are set: Kanbase is first of all a portfolio project. Candidates, if needed later: daily personal use for a month; a board usable within 2 seconds on a 4G connection; someone new to the project running it locally in under 10 minutes; a Lighthouse accessibility score of at least 95.
