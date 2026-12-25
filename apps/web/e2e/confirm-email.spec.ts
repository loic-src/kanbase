import { expect, test } from '@playwright/test';
import { linkSentTo, PASSWORD, signUp, uniqueEmail } from './support';

test('confirms the address from another device, and the banner goes', async ({
  page,
  browser,
  request,
}) => {
  const email = uniqueEmail();
  await signUp(page, email);
  const banner = page.getByRole('region', { name: 'Confirm your email' });
  await expect(banner).toContainText(email);
  // Asked for: past 10 sign-ups an hour from an IP, no welcome email leaves,
  // and all the tests share one.
  await banner.getByRole('button', { name: 'Send the link again' }).click();
  await expect(page.getByText(`A link was sent to ${email}.`)).toBeVisible();

  const elsewhere = await browser.newContext({ locale: 'en-US' });
  const other = await elsewhere.newPage();
  await other.goto(await linkSentTo(request, email, '/confirm-email'));
  await expect(other.getByRole('status')).toContainText(email);
  await elsewhere.close();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'My boards' })).toBeVisible();
  await expect(banner).toBeHidden();
});

test('a new email waits for its confirmation, then signs in', async ({
  page,
  request,
}) => {
  const email = uniqueEmail();
  await signUp(page, email);
  const banner = page.getByRole('region', { name: 'Confirm your email' });
  await banner.getByRole('button', { name: 'Send the link again' }).click();
  await expect(page.getByText(`A link was sent to ${email}.`)).toBeVisible();
  await page.goto(await linkSentTo(request, email, '/confirm-email'));
  await expect(page.getByRole('status')).toContainText(email);

  await page.goto('/account');
  const row = page.getByRole('region', { name: 'Email', exact: true });
  const askFor = async (address: string) => {
    await row.getByRole('button', { name: 'Edit email' }).click();
    await row.getByLabel('New email').fill(address);
    await row.getByLabel('Current password').fill(PASSWORD);
    await row.getByRole('button', { name: 'Save' }).click();
    await expect(row.getByText(address)).toBeVisible();
    await expect(row.getByText(email)).toBeVisible();
  };

  const typo = uniqueEmail();
  await askFor(typo);
  await row.getByRole('button', { name: 'Cancel the change' }).click();
  await expect(row.getByText(typo)).toBeHidden();

  const newEmail = uniqueEmail();
  await askFor(newEmail);
  await page.goto(await linkSentTo(request, newEmail, '/confirm-email'));
  await expect(page.getByRole('status')).toContainText(newEmail);
  await page.context().clearCookies();
  await page.goto('/login');
  await page.getByLabel('Email').fill(newEmail);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/boards');
});
