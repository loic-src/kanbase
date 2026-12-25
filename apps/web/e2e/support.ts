import { expect, type APIRequestContext, type Page } from '@playwright/test';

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
