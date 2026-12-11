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
 * card; in « En cours »: a MEDIUM card and a card with no priority.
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
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Avec les tarifs.' }],
        },
      ],
    },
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
  await card(doing!.id, 'Préparer les photos', {});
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
  await page
    .getByRole('main')
    .getByRole('link', { name: 'Site du studio' })
    .click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Site du studio' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Site du studio · Kanbase');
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
  // No priority: no badge, nor any details line, only the title.
  await expect(
    list(page, 'En cours')
      .getByRole('listitem')
      .filter({ hasText: 'Préparer les photos' }),
  ).toHaveText('Préparer les photos');
});

test('names the tab after the board, back and forth', async ({ page }) => {
  await signUp(page);
  await seedBoard(page);
  await page.reload();
  const tile = page
    .getByRole('main')
    .getByRole('link', { name: 'Site du studio' });
  const back = page
    .getByRole('navigation')
    .getByRole('link', { name: /^Mes tableaux/ });

  await tile.click();
  await expect(page).toHaveTitle('Site du studio · Kanbase');
  await back.click();
  await expect(page).toHaveTitle('Mes tableaux · Kanbase');
  await tile.click();
  await expect(page).toHaveTitle('Site du studio · Kanbase');
  // A single <title>: the page's metadata, not one of its own competing.
  await expect(page.locator('title')).toHaveCount(1);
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

  // The card without priority shows under none of them, Moyenne included.
  await page
    .getByRole('group', { name: 'Priorité' })
    .getByRole('button', { name: 'Moyenne' })
    .click();
  await expect(list(page, 'En cours').getByRole('listitem')).toHaveText([
    /Maquette de la galerie/,
  ]);
});

test('shows why a card found by its description was found', async ({
  page,
}) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  const cards = list(page, 'À faire').getByRole('listitem');
  const card = cards.filter({ hasText: 'Envoyer le devis' });
  await expect(card).not.toContainText('Avec les tarifs.');
  await page
    .getByRole('searchbox', { name: 'Filtrer les cartes' })
    .fill('TARIFS');
  await expect(cards).toHaveCount(1);
  await expect(card).toContainText('Avec les tarifs.');
  await expect(card.locator('mark')).toHaveText('tarifs');
});

test('edits the title and description from the page menu', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  await page
    .getByRole('button', { name: 'Actions du tableau Site du studio' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le tableau' });
  await dialog.getByLabel('Titre').fill('Site Lumière');
  await dialog.getByLabel(/Description/).fill('Mise en ligne fin janvier.');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Site Lumière' }),
  ).toBeVisible();
  await expect(page.getByText('Mise en ligne fin janvier.')).toBeVisible();
  await expect(page).toHaveTitle('Site Lumière · Kanbase');
  await expect(
    page.getByRole('button', { name: 'Actions du tableau Site Lumière' }),
  ).toBeFocused();
  await page.reload();
  await expect(page.getByText('Mise en ligne fin janvier.')).toBeVisible();
});

test('the filters sit beside the title, even under a long description', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signUp(page);
  const { id } = (await (
    await page.request.post('/api/boards', {
      data: { title: 'Site du studio', description: 'Galerie. '.repeat(31) },
    })
  ).json()) as { id: string };
  await page.goto(`/boards/${id}`);

  const filter = (await page
    .getByRole('searchbox', { name: 'Filtrer les cartes' })
    .boundingBox())!;
  const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
  expect(
    Math.abs(filter.y + filter.height / 2 - (title.y + title.height / 2)),
  ).toBeLessThanOrEqual(4);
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
  await expect(page).toHaveTitle('Mes tableaux · Kanbase');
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
