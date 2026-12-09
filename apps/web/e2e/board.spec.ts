import type { BoardDetail } from '@kanbase/shared';
import { expect, test, type Page } from '@playwright/test';
import { signUp } from './support';

/** Calls the API from the signed-in page (its cookie), expecting success. */
async function call<T>(
  page: Page,
  method: 'get' | 'post' | 'patch',
  path: string,
  data?: unknown,
): Promise<T> {
  const response = await page.request[method](`/api${path}`, { data });
  expect(response.ok(), `${method} ${path}`).toBe(true);
  return (await response.json()) as T;
}

/**
 * A board « Site du studio » with, in « À faire »: a HIGH card with a past
 * due date, a description and a checklist 1/2, a LOW card, and an archived
 * card; in « En cours »: a MEDIUM card.
 */
async function seedBoard(page: Page): Promise<string> {
  const { id } = await call<{ id: string }>(page, 'post', '/boards', {
    title: 'Site du studio',
    description: 'Galerie, tarifs, contact.',
    locale: 'fr',
  });
  const { lists } = await call<BoardDetail>(page, 'get', `/boards/${id}`);
  const [todo, doing] = lists;
  const card = async (listId: string, title: string, patch: object) => {
    const created = await call<{ id: string }>(page, 'post', '/cards', {
      listId,
      title,
    });
    await call(page, 'patch', `/cards/${created.id}`, patch);
    return created.id;
  };
  const devis = await card(todo!.id, 'Envoyer le devis', {
    priority: 'HIGH',
    dueDate: '2020-01-02T10:00:00.000Z',
    description: 'Avec les tarifs.',
  });
  const first = await call<{ id: string }>(
    page,
    'post',
    `/cards/${devis}/checklist`,
    { text: 'Chiffrer' },
  );
  await call(page, 'post', `/cards/${devis}/checklist`, { text: 'Envoyer' });
  await call(page, 'patch', `/checklist/${first.id}`, { done: true });
  await card(todo!.id, 'Choisir l’hébergeur', { priority: 'LOW' });
  await card(todo!.id, 'Ancienne idée', { archived: true });
  await card(doing!.id, 'Maquette de la galerie', { priority: 'MEDIUM' });
  return id;
}

const list = (page: Page, title: string) =>
  page.getByRole('region', { name: title });

test('opens a board from its tile and shows its lists and cards', async ({
  page,
}) => {
  await signUp(page);
  await seedBoard(page);
  await page.reload();
  await page.getByRole('link', { name: 'Site du studio' }).click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Site du studio' }),
  ).toBeVisible();
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'À faire',
    'En cours',
    'Terminé',
  ]);
  const todo = list(page, 'À faire');
  const devis = todo
    .getByRole('listitem')
    .filter({ hasText: 'Envoyer le devis' });
  await expect(devis).toContainText('Haute');
  await expect(devis).toContainText('En retard · 2 janv. 2020');
  await expect(devis).toContainText('1/2');
  await expect(devis).toContainText('Contient une description');
  await expect(todo).not.toContainText('Ancienne idée');
  await expect(todo.getByRole('listitem')).toHaveCount(2);
});

test('filters the cards by text and priority', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  const filter = page.getByRole('searchbox', { name: 'Filtrer les cartes' });
  await filter.fill('galerie');
  await expect(list(page, 'À faire').getByRole('listitem')).toHaveCount(0);
  await expect(list(page, 'En cours').getByRole('listitem')).toHaveCount(1);
  await filter.press('Escape');

  await page
    .getByRole('group', { name: 'Priorité' })
    .getByRole('button', { name: 'Basse' })
    .click();
  await expect(list(page, 'À faire').getByRole('listitem')).toHaveText([
    /Choisir l’hébergeur/,
  ]);
  await expect(list(page, 'En cours').getByRole('listitem')).toHaveCount(0);
});

test('edits the description in place', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  await page.getByRole('button', { name: 'Galerie, tarifs, contact.' }).click();
  const field = page.getByRole('textbox', { name: 'Description du tableau' });
  await expect(field).toBeFocused();
  await field.fill('Mise en ligne fin janvier.');
  await field.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Mise en ligne fin janvier.' }),
  ).toBeFocused();
  await page.reload();
  await page
    .getByRole('button', { name: 'Mise en ligne fin janvier.' })
    .click();
  await field.fill('');
  await field.press('Enter');
  await expect(
    page.getByRole('button', { name: 'Ajouter une description' }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole('button', { name: 'Ajouter une description' }),
  ).toBeVisible();
});

test('the filters stay beside the title while the description is edited', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  const filter = page.getByRole('searchbox', { name: 'Filtrer les cartes' });
  const title = page.getByRole('heading', { level: 1 });
  const before = (await filter.boundingBox())!;
  const titleBox = (await title.boundingBox())!;
  // Centred on the title line.
  expect(
    Math.abs(before.y + before.height / 2 - (titleBox.y + titleBox.height / 2)),
  ).toBeLessThanOrEqual(4);

  await page.getByRole('button', { name: 'Galerie, tarifs, contact.' }).click();
  await expect(
    page.getByRole('textbox', { name: 'Description du tableau' }),
  ).toBeVisible();
  expect((await filter.boundingBox())!.y).toBe(before.y);
});

test('deletes the board from its page', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  await page
    .getByRole('button', { name: 'Actions du tableau Site du studio' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Supprimer le tableau' })
    .click();

  await expect(page).toHaveURL('/boards');
  await expect(
    page.getByRole('heading', { name: 'Créez votre premier tableau' }),
  ).toBeVisible();
  await expect(page.getByText('Tableau introuvable')).toHaveCount(0);
});

for (const id of ['not-a-uuid', '6f1c1a2e-4b7d-4c1e-9a43-2d1b3c4e5f60']) {
  test(`says a board is not found: ${id}`, async ({ page }) => {
    await signUp(page);
    await page.goto(`/boards/${id}`);
    await expect(
      page.getByRole('heading', { name: 'Tableau introuvable' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Retour à mes tableaux' }).click();
    await expect(page).toHaveURL('/boards');
  });
}

test('on a phone, only the lists scroll sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);
  await expect(page.getByRole('heading', { level: 2 })).toHaveCount(3);

  const pageScrolls = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(pageScrolls).toBe(false);
  const listsScroll = await page
    .getByRole('main')
    .evaluate((main) => main.scrollWidth > main.clientWidth);
  expect(listsScroll).toBe(true);
});
