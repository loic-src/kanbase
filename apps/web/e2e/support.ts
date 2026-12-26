import {
  expect,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';

export const PASSWORD = 'correct-horse';

/** A fresh address per test: the database is shared, and the login limit counts per email. */
export const uniqueEmail = () =>
  `camille.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com`;

/** Signs up as Camille Martin (English page), landing on the boards. */
export async function signUp(page: Page, email = uniqueEmail()) {
  await page.goto('/signup');
  await page.getByLabel('First name').fill('Camille');
  await page.getByLabel('Last name', { exact: true }).fill('Martin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create my account' }).click();
  await expect(page).toHaveURL('/boards');
}

/**
 * The page beside the sidebar: its links and buttons can share their
 * names with the sidebar's (a board, "New board").
 */
export const appPage = (page: Page) => page.locator('[data-slot="app-page"]');

/** Opens the account menu, at the sidebar's foot. */
export async function openAccountMenu(page: Page) {
  await page.getByRole('button', { name: /^(Compte de|Account of) / }).click();
  return page.getByRole('menu');
}

/**
 * The link to a page in the latest email sent to an address, once it arrives
 * (e2e/mail-server.ts).
 */
export async function linkSentTo(
  request: APIRequestContext,
  to: string,
  path: string,
) {
  let link: string | undefined;
  await expect(async () => {
    const answer = await request.get('http://localhost:3102/emails');
    const emails = (await answer.json()) as { to: string; text: string }[];
    const mail = emails.findLast(
      (sent) => sent.to === to && sent.text.includes(`${path}#`),
    );
    link = /http\S+/.exec(mail!.text)![0];
  }).toPass({ timeout: 10_000 });
  return link!;
}

const tokenOf = (link: string) => new URL(link).hash.replace('#token=', '');

/** Sends a change to the API as the page's user. */
export async function post<T>(
  request: APIRequestContext,
  path: string,
  data?: object,
): Promise<T> {
  const answer = await request.post(`/api${path}`, { data });
  expect(answer.ok()).toBe(true);
  return (await answer.json()) as T;
}

/** Confirms the address of the signed-in user, as the link would. */
export async function confirmEmail(page: Page, email: string) {
  // The welcome email has one too, but they stop after ten sign-ups an hour
  // from one address, which the whole suite goes past.
  const asked = await page.request.post('/api/auth/email/confirmation');
  expect(asked.ok()).toBe(true);
  await post(page.request, '/auth/email/confirm', {
    token: tokenOf(await linkSentTo(page.request, email, '/confirm-email')),
  });
}

/** Ada's board with one card, open in her browser; Grace has joined it. */
export async function shareBoard(browser: Browser, ada: Page) {
  const [adaEmail, graceEmail] = [uniqueEmail(), uniqueEmail()];
  await signUp(ada, adaEmail);
  await confirmEmail(ada, adaEmail);
  const { id } = await post<{ id: string }>(ada.request, '/boards', {
    title: 'Launch',
    locale: 'en',
  });
  const { lists } = (await (
    await ada.request.get(`/api/boards/${id}`)
  ).json()) as { lists: { id: string }[] };
  const card = await post<{ id: string }>(ada.request, '/cards', {
    listId: lists[0]!.id,
    title: 'Send the quote',
  });
  await post(ada.request, `/boards/${id}/invitations`, { email: graceEmail });

  const context = await browser.newContext();
  const grace = await context.newPage();
  await signUp(grace, graceEmail);
  await post(grace.request, '/invitations/link/accept', {
    token: tokenOf(await linkSentTo(ada.request, graceEmail, '/invitation')),
  });
  return { boardId: id, listId: lists[0]!.id, cardId: card.id, grace };
}
