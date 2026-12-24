import { expect, test, type APIRequestContext } from '@playwright/test';
import { PASSWORD, signUp, uniqueEmail } from './support';

const NEW_PASSWORD = 'battery-staple';

/** The link in the email sent to this address, once it arrives. */
async function linkSentTo(request: APIRequestContext, to: string) {
  let link: string | undefined;
  await expect(async () => {
    const answer = await request.get('http://localhost:3102/emails');
    const emails = (await answer.json()) as { to: string; text: string }[];
    link = /http\S+/.exec(emails.find((mail) => mail.to === to)!.text)![0];
  }).toPass({ timeout: 10_000 });
  return link!;
}

test('gets back in with a link sent by email, which works once', async ({
  page,
  context,
  request,
}) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await context.clearCookies();

  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL('/forgot-password');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByRole('status')).toContainText(email);

  const link = await linkSentTo(request, email);
  await page.goto(link);
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Save the password' }).click();
  await page.getByRole('link', { name: 'Sign in' }).click();

  const signIn = page.getByRole('button', { name: 'Sign in' });
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await signIn.click();
  await expect(page.locator('form').getByRole('alert')).toHaveText(
    'Incorrect email or password.',
  );
  await page.getByLabel('Password', { exact: true }).fill(NEW_PASSWORD);
  await signIn.click();
  await expect(page).toHaveURL('/boards');

  await page.goto(link);
  await page.getByLabel('New password').fill('another-password');
  await page.getByRole('button', { name: 'Save the password' }).click();
  await expect(
    page.getByRole('heading', { name: 'This link no longer works' }),
  ).toBeVisible();
});
