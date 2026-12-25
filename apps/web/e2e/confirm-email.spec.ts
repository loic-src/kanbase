import { expect, test } from '@playwright/test';
import { linkSentTo, signUp, uniqueEmail } from './support';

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
  await other.getByRole('button', { name: 'Confirm my address' }).click();
  await expect(other.getByRole('status')).toContainText(email);
  await elsewhere.close();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'My boards' })).toBeVisible();
  await expect(banner).toBeHidden();
});
