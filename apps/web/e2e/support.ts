import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'motdepasse';

/** A fresh address per test: the database is shared, and the login limit counts per email. */
export const uniqueEmail = () =>
  `camille.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@exemple.fr`;

/** Signs up as Camille Martin (French page), landing on the boards. */
export async function signUp(page: Page, email = uniqueEmail()) {
  await page.goto('/signup');
  await page.getByLabel('Prénom').fill('Camille');
  await page.getByLabel('Nom', { exact: true }).fill('Martin');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page).toHaveURL('/boards');
}

/** Opens the account menu of the header. */
export async function openAccountMenu(page: Page) {
  await page.getByRole('button', { name: /^(Compte de|Account of) / }).click();
  return page.getByRole('menu');
}
