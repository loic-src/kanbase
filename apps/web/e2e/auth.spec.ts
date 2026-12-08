import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'motdepasse';

/** A fresh address per test: the database is shared, and the login limit counts per email. */
const uniqueEmail = () =>
  `camille.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@exemple.fr`;

/** The form's alert (Next's route announcer is an alert too). */
const formAlert = (page: Page) => page.locator('form').getByRole('alert');

async function signUp(page: Page, email: string) {
  await page.goto('/signup');
  await page.getByLabel('Prénom').fill('Camille');
  await page.getByLabel('Nom', { exact: true }).fill('Martin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL('/boards');
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

test('signs up, lands on the boards and stays signed in', async ({ page }) => {
  await signUp(page, uniqueEmail());
  await expect(
    page.getByRole('heading', { name: 'Bonjour, Camille' }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('heading', { name: 'Bonjour, Camille' }),
  ).toBeVisible();
});

test('signs out, then the boards need signing in again', async ({ page }) => {
  await signUp(page, uniqueEmail());
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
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
  await expect(formAlert(page)).toHaveText('Email ou mot de passe incorrect.');
});

test('says when the email already has an account', async ({ page }) => {
  const email = uniqueEmail();
  await signUp(page, email);
  await page.context().clearCookies();

  await page.goto('/signup');
  await page.getByLabel('Prénom').fill('Camille');
  await page.getByLabel('Nom', { exact: true }).fill('Martin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();

  await expect(
    page.getByText('Un compte existe déjà avec cet email.'),
  ).toBeVisible();
  await expect(page.getByLabel('Email')).toHaveAttribute(
    'aria-invalid',
    'true',
  );
});

test('stops after too many attempts', async ({ page }) => {
  const email = uniqueEmail();
  await page.goto('/login');
  const button = page.getByRole('button', { name: 'Se connecter' });
  // 5 attempts per 15 minutes: the 6th is refused.
  for (let attempt = 0; attempt < 6; attempt++) {
    await signIn(page, email, `mauvais-${attempt}`);
    await expect(formAlert(page)).toBeVisible();
    if (attempt < 5) await expect(button).toBeEnabled();
  }
  await expect(formAlert(page)).toContainText('Trop de tentatives');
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
  await expect(
    page.getByRole('button', { name: 'Se connecter' }),
  ).toBeVisible();
});

test('the sign-in page sends a signed-in user to the boards', async ({
  page,
}) => {
  await signUp(page, uniqueEmail());
  await page.goto('/login');
  await expect(page).toHaveURL('/boards');
});

test.describe('with an English browser', () => {
  test.use({ locale: 'en-US' });

  test('shows the sign-in page in English', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page).toHaveTitle('Sign in · Kanbase');
  });
});
