import { expect, test, type Page } from '@playwright/test';
import { openAccountMenu, PASSWORD, signUp, uniqueEmail } from './support';

/** The form's alert (Next's route announcer is an alert too). */
const formAlert = (page: Page) => page.locator('form').getByRole('alert');

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('signs up, lands on the boards and stays signed in', async ({ page }) => {
  await signUp(page, uniqueEmail());
  await expect(page.getByRole('heading', { name: 'My boards' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Account of Camille Martin' }),
  ).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'My boards' })).toBeVisible();
});

test('signs out, then the boards need signing in again', async ({ page }) => {
  await signUp(page, uniqueEmail());
  await (
    await openAccountMenu(page)
  )
    .getByRole('menuitem', { name: 'Sign out' })
    .click();
  await expect(page).toHaveURL('/login');

  await page.goto('/boards');
  await expect(page).toHaveURL('/login?next=%2Fboards');
});

test('signs in and goes back to the page asked for', async ({
  page,
  context,
}) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await context.clearCookies();

  await page.goto('/boards?view=all');
  await expect(page).toHaveURL('/login?next=%2Fboards%3Fview%3Dall');
  await signIn(page, email);
  await expect(page).toHaveURL('/boards?view=all');
});

test('never leaves the site after signing in', async ({ page, context }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await context.clearCookies();

  await page.goto('/login?next=//evil.example');
  await signIn(page, email);
  await expect(page).toHaveURL('/boards');
});

test('says the email or password is wrong', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await page.context().clearCookies();

  await page.goto('/login');
  await signIn(page, email, 'mauvais-mot-de-passe');
  await expect(formAlert(page)).toHaveText('Incorrect email or password.');
});

test('says when the email already has an account', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await page.context().clearCookies();

  await page.goto('/signup');
  await page.getByLabel('First name').fill('Camille');
  await page.getByLabel('Last name', { exact: true }).fill('Martin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Create my account' }).click();

  await expect(
    page.getByText('An account already exists with this email.'),
  ).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test('stops after too many attempts', async ({ page }) => {
  const email = uniqueEmail();
  await page.goto('/login');
  const button = page.getByRole('button', { name: 'Sign in' });
  // 5 attempts per 15 minutes: the 6th is refused.
  for (let attempt = 0; attempt < 6; attempt++) {
    await signIn(page, email, `mauvais-${attempt}`);
    await expect(formAlert(page)).toBeVisible();
    if (attempt < 5) await expect(button).toBeEnabled();
  }
  await expect(formAlert(page)).toContainText('Too many attempts');
  await expect(button).toBeDisabled();
});

test('a stale session cookie ends on the sign-in page, without a loop', async ({
  page,
  baseURL,
}) => {
  await page
    .context()
    .addCookies([{ name: 'access_token', value: 'forged', url: baseURL }]);
  await page.goto('/boards');

  await expect(page).toHaveURL('/login?next=%2Fboards');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
});

test('the sign-in page sends a signed-in user to the boards', async ({
  page,
}) => {
  await signUp(page, uniqueEmail());
  await page.goto('/login');
  await expect(page).toHaveURL('/boards');
});

test.describe('with an English browser', () => {
  test.use({ locale: 'fr-FR' });

  test('shows the sign-in page in French', async ({ page }) => {
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: 'Connexion' }),
    ).toBeVisible();
    await expect(page).toHaveTitle('Connexion · Kanbase');
  });
});

for (const { path, button, fields } of [
  { path: '/login', button: 'Sign in', fields: ['Email'] },
  {
    path: '/signup',
    button: 'Create my account',
    fields: ['First name', 'Last name', 'Email'],
  },
])
  test(`keeps the password out of the address when ${path} is sent before its scripts load`, async ({
    page,
  }) => {
    const email = uniqueEmail();
    if (path === '/login') {
      await signUp(page, email);
      await page.context().clearCookies();
    }
    const leaks: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes(PASSWORD)) leaks.push(request.url());
    });
    // A slow network: the page is there, its scripts are not.
    let release = () => {};
    const released = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/*.js*', async (route) => {
      await released;
      await route.continue();
    });
    await page.goto(path, { waitUntil: 'commit' });
    for (const label of fields)
      await page
        .getByLabel(label, { exact: true })
        .fill(label === 'Email' ? email : 'Camille');
    const password = page.getByLabel('Password', { exact: true });
    await password.fill(PASSWORD);
    await password.press('Enter');
    await expect(page.getByRole('button', { name: button })).toBeDisabled();

    // Once they are, what was typed is still there and can be sent.
    release();
    await page.getByRole('button', { name: button }).click();
    await expect(page).toHaveURL('/boards');
    expect(leaks).toEqual([]);
  });
