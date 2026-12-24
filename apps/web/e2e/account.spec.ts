import { expect, test, type Page } from '@playwright/test';
import { openAccountMenu, PASSWORD, signUp, uniqueEmail } from './support';

/** One block of the page: they share the "Current password" label. */
const block = (page: Page, name: string) =>
  page.getByRole('region', { name, exact: true });

async function openAccount(page: Page) {
  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: 'My account' }).click();
  await expect(page).toHaveURL('/account');
}

test('changes the name, email and password, then signs in with them', async ({
  page,
}) => {
  await signUp(page);
  await openAccount(page);

  const information = block(page, 'Information');
  await information.getByLabel('Last name').fill('Durand');
  await information.getByRole('button', { name: 'Save' }).click();
  await expect(
    page.getByRole('button', { name: 'Account of Camille Durand' }),
  ).toBeVisible();

  const newEmail = uniqueEmail();
  const email = block(page, 'Email');
  await email.getByLabel('Email', { exact: true }).fill(newEmail);
  await email.getByLabel('Current password').fill(PASSWORD);
  await email.getByRole('button', { name: 'Change email' }).click();
  await expect(page.getByText('Your email is changed.')).toBeVisible();

  const newPassword = 'battery-staple';
  const password = block(page, 'Password');
  await password.getByLabel('Current password').fill(PASSWORD);
  await password.getByLabel('New password').fill(newPassword);
  await password.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByText('Your password is changed.')).toBeVisible();

  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/login');
  await page.getByLabel('Email').fill(newEmail);
  await page.getByLabel('Password', { exact: true }).fill(newPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/boards');
});

test('a wrong current password keeps the user signed in, on the page', async ({
  page,
}) => {
  await signUp(page);
  await openAccount(page);
  const password = block(page, 'Password');
  await password.getByLabel('Current password').fill('not-my-password');
  await password.getByLabel('New password').fill('battery-staple');
  await password.getByRole('button', { name: 'Change password' }).click();
  await expect(
    password.getByText('This is not your current password.'),
  ).toBeVisible();

  await page.reload();
  await expect(page).toHaveURL('/account');
  await expect(password).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens from the menu, which closes, and fits the screen', async ({
    page,
  }) => {
    await signUp(page);
    await page.getByRole('button', { name: 'Open the menu' }).click();
    const drawer = page.getByRole('dialog', { name: 'Menu' });
    await expect(drawer).toBeVisible();
    await openAccount(page);
    await expect(drawer).toBeHidden();
    await expect(block(page, 'Password')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});
