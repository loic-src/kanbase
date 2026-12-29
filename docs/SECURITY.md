# Kanbase — Security

This document explains **how Kanbase protects accounts and data, and where that protection stops**. How the rest is built is in [TECHNICAL.md](TECHNICAL.md); what the product does is in [PRD.md](PRD.md).

## In short

- **Your boards are yours.** Every request is checked against the boards you own or were invited to. To anyone else, a board does not exist.
- **Passwords and links cannot be read back.** The database keeps only a hash of each password and of each link sent by email.
- **Scripts cannot read the session**, and changing the password closes every session.
- **Guessing is slowed down**: after five wrong passwords, an address is blocked for 15 minutes on the network they came from.
- **Nothing reaches production unchecked**: every change goes through a reviewed pull request, tests and security scans.

## Reporting a vulnerability

[Open an issue](https://github.com/loic-src/kanbase/issues/new) saying only that you found a security problem, **without any detail**: issues are public. The maintainer will agree with you on a private way to send what you found, how to reproduce it and what it allows. Try it on your own accounts and boards only, never on someone else's data.

Kanbase is a personal project, without a bounty or a guaranteed response time. Only the version online, built from `main`, is maintained.

## Access to data

A board has an owner and editors. Editors can change everything on it, but not delete it nor remove someone else.

- *A stranger learns nothing.* To anyone who is not on the board, or no longer is, the board and all it holds answer 404, exactly like something that does not exist. An editor who tries what only the owner can do gets 403, since they already know the board exists.
- *The check cannot be outrun.* A change to a board locks it, then checks access again before writing: someone removed a moment earlier cannot slip one last change in.
- *It is tested.* The API's tests try the routes as a stranger, an editor and a removed member, on a real database.

## Accounts and sessions

### Sessions

Signing in returns a JWT valid for 7 days in a cookie that scripts cannot read (`HttpOnly`), sent only to the same site (`SameSite=Lax`), and only over HTTPS in production. A global guard checks it on every request and reloads the user, so a deleted account loses access at once. Routes are protected by default; only those marked public (health, sign-up, sign-in, forgotten password, confirming an address, reading or declining an invitation's link) are not.

Each session also carries the account's session version. Raising that number, as changing or resetting the password does, closes every session opened before.

### Passwords

Passwords are hashed with argon2id. A failed sign-in gives the same answer in the same time whether the email exists or not, so the response leaks nothing. Changing the email or the password asks for the current password, checked before anything else: without it, the answer does not say whether the new email already has an account. Changing the password raises the session version, which closes every session, then opens a new one for the device in use.

### Failed sign-ins

Failed sign-ins are counted per pair of IP address and email, and the fifth within 15 minutes blocks that pair for 15 minutes. An IP alone would block everyone behind the same relay, and an email alone would let anyone lock someone else out. Only failures count, and a success resets the count; resetting a forgotten password resets it on every IP. Attempts still being checked count as failures until they end, so that sending many at once gives no more than five guesses. An IPv6 address counts as its /64 network, which one subscriber holds whole. Changing the email or the password shares the same count, otherwise an open session would give more guesses at the same password. The counters live in memory, which is enough for the single API instance.

### Forms sent too early

On a slow network, the pages with a password show before their scripts run, and a browser that sends a form by itself puts its fields, password included, in the address (so in the history and the server logs). Their button therefore stays disabled until the scripts run, which also blocks the Enter key, and the forms are declared as `post`, which never uses the address. What was typed in the meantime is kept.

## Links sent by email

### Forgotten passwords

The link sent by email holds a random token (32 bytes), of which the database keeps only a hash: reading the database gives no working link. It is valid for one hour.

- *Nobody learns who has an account.* The API answers before it looks for the account and sends the email, so neither the answer nor its timing depends on it. The counterpart: a failure to send is only written in the logs, without the address or the link.
- *The link stays private.* The token comes after the `#` of the address, a part browsers never send to a server, so it appears in no access log. The address of the site comes from the configuration, never from the request, which could be forged.
- *It works once.* Using a link deletes its token in the same transaction as the password change; of two simultaneous requests, only one succeeds. Opening the page does not use the link, so mail scanners that visit links do no harm.
- *It cannot flood a mailbox.* Three emails an hour per address, ten requests an hour per IP, counted in memory like failed sign-ins. An email that could not leave does not count, and the link sent before it keeps working. Changing the password starts the count over, since it cancels the links already sent: an intruder cannot use up the emails the owner needs to come back.
- *The email never quotes the account's name*: anyone can sign up with someone else's address, and would otherwise choose a text that Kanbase sends them.

### Confirming an address

The link follows the same rules as the one for forgotten passwords (random token kept as a hash, after the `#`, sent after the answer), but is valid for 24 hours, with three other differences:

- *The click in the email is enough.* The page confirms by itself once it runs in a browser; loading its address confirms nothing. A mail scanner that runs pages could therefore confirm an address in its owner's place: a rare case, accepted to spare everyone a second click.
- *It can be used again until it expires.* Confirming twice changes nothing, and someone who clicks the email again should not read that something went wrong.
- *It is tied to an address, not only to an account*: once an email is replaced, the link sent to the old one confirms nothing.

Someone can sign up with an address that is not theirs. The email then says to ignore it, and the real owner can take the account over at any time with "Forgot your password?", which closes the sessions already open. Signing up never fails because of the email; past ten sign-ups an hour from one IP, the welcome email is skipped, so that creating accounts cannot use up the day's emails.

### Changing one's email

The new address waits in the `EmailConfirmation` row: a change is under way when that row, not expired, names another address than the account's. The same link and the same page then confirm the address and put it in place, in one transaction.

- *A typo or a stolen session takes nothing away.* The current address keeps signing in and receiving "forgot password" links until the new one is confirmed, and an email warns it of the request. The warning leaves first: if it cannot, the change is refused. It does not quote the new address, which whoever asked for the change chose.
- *Changing or resetting the password cancels it*, so an owner who takes the account back does not lose it a moment later. These transactions start by locking the user's row, so a request begun before the password changed cannot slip in after it. The limit: once an intruder who knows the password has confirmed their own address, the owner can no longer undo it alone.
- *The new address is not reserved.* It is checked at the request (409) and again at the confirmation, where the database's unique constraint decides. Asking for the link again once another account took it cancels the change (409).
- *If the link cannot be sent, nothing changes* (503): a previous request stays as it was, and an attempt that sent nothing does not count in the hourly limit.
- *An address never confirmed is replaced at once*, without a warning: it may be mistyped, and belong to a stranger.

### Invitations

The link holds a random token kept as a hash, after the `#`, like the others, and is valid for 7 days.

- *Nobody learns who has an account.* An invitation waits in the same way whether or not the address has one, and sending it never looks for an account.
- *The email cannot carry a message.* It quotes the owner's confirmed address, but neither their name nor the board's title, which are free text; the title shows on the link's page. For the same reason, an address that is valid but reads like a text (`"any text"@domain`) is replaced by "Someone".
- *It cannot be used to send spam.* Twenty invitation emails a day per account, ten of them at most to one address, counted in memory; and twenty people per board, invitations included.
- *An address must be proven.* The link proves it, so joining with it also confirms the account's address, which must be the one invited. Without the link, invitations show only to an account whose address is already confirmed: signing up with someone else's address opens nothing.
- *It can be used again, by the same person.* Once accepted, the invitation is kept, tied to the editor: a second click leads to the board. It is deleted with them when they leave or are removed, along with any other invitation waiting for their address, so an old link never brings anyone back.

## What the API accepts

- **Fields.** Every body is validated: an unknown field, a wrong type or a text too long is refused with a 400, never ignored.
- **Descriptions.** A card's description is stored as a structured document, not as HTML. The API accepts only the blocks and styles the editor offers, and links only to `http`, `https` and `mailto` addresses, so a description cannot carry a script. The page draws it piece by piece and checks each link again.
- **Queries.** The database is read through Prisma. The few queries written by hand pass their values as parameters, never pasted into the SQL.
- **Other sites.** Another site cannot act in a visitor's name: browsers do not attach the session cookie to the changes it sends (`SameSite=Lax`), and CORS lets only the front end's origin read the API's answers.

## Knowing the visitor's IP

On Vercel, every request reaches the API from Vercel's servers, so the API cannot see the visitor's address itself. The front end's relay therefore sends the visitor's IP in a header, along with a secret shared by both sides (`RELAY_SECRET`) in another; the API believes that IP only when the secret matches (compared in constant time), and removes both headers before anything else reads them. The API also trusts exactly one proxy in front of it (Railway's), never more: trusting more would let a client forge its address in `X-Forwarded-For`.

<p align="center">
  <img src="../.github/assets/diagrams/api-relay.svg" width="880" alt="Sign-in: the browser sends POST /api/auth/login to Next.js, which relays POST /auth/login with the client IP to the API; the API answers with the session cookie, which Next.js passes on as a first-party cookie. Every later request, such as GET /api/boards, goes the same way with the cookie.">
</p>

## Configuration, dependencies and deployment

- **Secrets** live in environment variables, never in the repository. The API validates every variable at startup, so a missing secret stops it with a clear message. GitHub scans the repository for secrets and blocks a push that contains one.
- **Dependencies.** Every pull request runs `npm audit`, and Dependabot raises an alert when a flaw is published later.
- **Code.** CodeQL looks for security flaws in every pull request.
- **Docker images** are scanned by Trivy, which fails the build on a high or critical flaw that has a fix. They run as an ordinary user, not as root, and contain neither npm nor the tools the app doesn't need.

The checks are detailed in [CI/CD](TECHNICAL.md#cicd).

## Known limits

These are accepted for now, given the size of the project:

- **Signing up tells whether an address has an account**, since it must refuse one already used; so does changing one's email, once the password is given. Signing in, a forgotten password and invitations do not.
- **Signing out clears the cookie, without canceling the session itself.** A copy of the cookie taken beforehand would work until it expires, 7 days after signing in. Changing the password closes it.
- **The counters are kept in memory**: they start over when the API restarts, and would have to move to a shared store if it ran on several instances.
- **An attacker with many IP addresses** gets five guesses from each, every 15 minutes. There is no two-factor authentication.
- **No Content Security Policy** is sent, the browser's second line of defense against an injected script. The first one is described in [What the API accepts](#what-the-api-accepts).
- **Boards are not end-to-end encrypted**: whoever runs the server and its database can read them.
