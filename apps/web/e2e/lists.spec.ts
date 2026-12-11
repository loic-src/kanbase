import { expect, test, type Page } from '@playwright/test';
import { signUp } from './support';

/** An empty board « Lancement » (its three French lists), opened. */
async function openNewBoard(page: Page) {
  const response = await page.request.post('/api/boards', {
    data: { title: 'Lancement', locale: 'fr' },
  });
  expect(response.ok()).toBe(true);
  const { id } = (await response.json()) as { id: string };
  await page.goto(`/boards/${id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lancement' }),
  ).toBeVisible();
}

const list = (page: Page, title: string) =>
  page.getByRole('region', { name: title });
const titles = (page: Page) => page.getByRole('heading', { level: 2 });
const listMenu = (page: Page, title: string) =>
  page.getByRole('button', { name: `Actions de la liste ${title}` }).click();

test('adds cards one after the other, and a list', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);

  const todo = list(page, 'À faire');
  await todo.getByRole('button', { name: 'Ajouter une carte' }).click();
  const field = todo.getByRole('textbox', { name: 'Titre de la carte' });
  await field.fill('Écrire le communiqué');
  await field.press('Enter');
  await expect(field).toHaveValue('');
  await field.fill('Réserver la salle');
  await field.press('Enter');
  await expect(todo.getByRole('listitem')).toHaveText([
    /Écrire le communiqué/,
    /Réserver la salle/,
  ]);
  await field.press('Escape');
  await expect(field).toBeHidden();

  await page.getByRole('button', { name: 'Ajouter une liste' }).click();
  const name = page.getByRole('textbox', { name: 'Nom de la liste' });
  await name.fill('Recette');
  await name.press('Enter');
  await expect(titles(page)).toHaveText([
    'À faire',
    'En cours',
    'Terminé',
    'Recette',
  ]);
  await expect(name).toBeFocused();
});

test('renames, moves and deletes lists', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);

  await listMenu(page, 'En cours');
  await page.getByRole('menuitem', { name: 'Renommer…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Renommer la liste' });
  await dialog.getByLabel('Nom').fill('En revue');
  await dialog.getByLabel('Nom').press('Enter');
  await expect(dialog).toBeHidden();
  await expect(titles(page)).toHaveText(['À faire', 'En revue', 'Terminé']);

  await listMenu(page, 'Terminé');
  await page.getByRole('menuitem', { name: 'Déplacer vers la gauche' }).click();
  // The menu stays open to move again; it hides the rest of the page from
  // assistive technologies until closed.
  await page.keyboard.press('Escape');
  await expect(titles(page)).toHaveText(['À faire', 'Terminé', 'En revue']);
  await page.reload();
  await expect(titles(page)).toHaveText(['À faire', 'Terminé', 'En revue']);

  // Empty: gone at once.
  await listMenu(page, 'Terminé');
  await page.getByRole('menuitem', { name: 'Supprimer la liste' }).click();
  await expect(titles(page)).toHaveText(['À faire', 'En revue']);

  // With cards: asks first.
  const todo = list(page, 'À faire');
  await todo.getByRole('button', { name: 'Ajouter une carte' }).click();
  const field = todo.getByRole('textbox', { name: 'Titre de la carte' });
  await field.fill('Devis');
  await field.press('Enter');
  await expect(todo.getByRole('listitem')).toHaveCount(1);
  await field.press('Escape');
  await listMenu(page, 'À faire');
  await page.getByRole('menuitem', { name: 'Supprimer la liste' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Sa carte sera supprimée définitivement');
  await confirm.getByRole('button', { name: 'Supprimer la liste' }).click();
  await expect(titles(page)).toHaveText(['En revue']);
});

test('reports a network failure in a toast, then retries', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);
  await page.route('**/api/cards', (route) => route.abort());

  const todo = list(page, 'À faire');
  await todo.getByRole('button', { name: 'Ajouter une carte' }).click();
  const field = todo.getByRole('textbox', { name: 'Titre de la carte' });
  await field.fill('Devis');
  await field.press('Enter');
  // Next has its own alert (the route announcer): find the toast by its text.
  const toast = page
    .getByRole('alert')
    .filter({ hasText: 'La carte n’a pas pu être ajoutée.' });
  await expect(toast).toBeVisible();
  await expect(field).toHaveValue('Devis');

  await page.unroute('**/api/cards');
  await toast.getByRole('button', { name: 'Réessayer' }).click();
  await expect(todo.getByRole('listitem')).toHaveText([/Devis/]);
  await expect(toast).toBeHidden();
});

test('a list keeps the colour chosen in its menu when it moves', async ({
  page,
}) => {
  await signUp(page);
  await openNewBoard(page);

  await listMenu(page, 'En cours');
  await page.getByRole('menuitem', { name: /^Couleur/ }).click();
  await expect(
    page.getByRole('menuitemradio', { name: 'Rouge' }),
  ).toBeFocused();
  await page.getByRole('menuitemradio', { name: 'Vert' }).click();
  await expect(page.getByRole('menuitem', { name: /^Couleur/ })).toContainText(
    'Vert',
  );
  // The menu hides the rest of the page from assistive technologies.
  await expect(
    page.getByRole('region', { name: 'En cours', includeHidden: true }),
  ).toHaveAttribute('style', /--list-6/);

  await page.getByRole('menuitem', { name: 'Déplacer vers la droite' }).click();
  await page.keyboard.press('Escape');
  await expect(titles(page)).toHaveText(['À faire', 'Terminé', 'En cours']);
  await page.reload();
  await expect(list(page, 'En cours')).toHaveAttribute('style', /--list-6/);
  await expect(list(page, 'Terminé')).toHaveAttribute('style', /--list-3/);
});

test('on a phone, the menu and the board follow a list moved from its menu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  await openNewBoard(page);
  await listMenu(page, 'À faire');
  const menu = page.getByRole('menu');
  const right = page.getByRole('menuitem', { name: 'Déplacer vers la droite' });
  // The open menu hides the rest of the page from assistive technologies.
  const trigger = page.getByRole('button', {
    name: 'Actions de la liste À faire',
    includeHidden: true,
  });
  const shownTitles = page.getByRole('heading', {
    level: 2,
    includeHidden: true,
  });
  for (const order of [
    ['En cours', 'À faire', 'Terminé'],
    ['En cours', 'Terminé', 'À faire'],
  ]) {
    await right.click();
    await expect(shownTitles).toHaveText(order);
    // The list comes into view, and its menu stays by its button.
    await expect(trigger).toBeInViewport();
    await expect
      .poll(async () => {
        const button = (await trigger.boundingBox())!;
        const box = (await menu.boundingBox())!;
        return Math.abs(box.y - (button.y + button.height)) < 20 &&
          box.x < button.x + button.width &&
          box.x + box.width > button.x
          ? 'by its button'
          : `menu at ${box.x},${box.y}, button at ${button.x},${button.y}`;
      })
      .toBe('by its button');
  }
});

test('the fields to add a card and a list sit 8 px from their button', async ({
  page,
}) => {
  await signUp(page);
  await openNewBoard(page);
  /** From the field's focus ring (it has the focus) to its Add button. */
  const gap = () =>
    page.locator('form').evaluate((form) => {
      const field = form.querySelector('textarea, input')!;
      const ringed = field.tagName === 'INPUT' ? field.parentElement! : field;
      const style = getComputedStyle(ringed);
      const ring =
        parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
      const button = form
        .querySelector('button[type="submit"]')!
        .getBoundingClientRect();
      return button.top - ringed.getBoundingClientRect().bottom - ring;
    });
  await page
    .getByRole('region', { name: 'À faire' })
    .getByRole('button', { name: 'Ajouter une carte' })
    .click();
  // The pointer rests on the field: it must not lift like a card.
  await page.getByRole('textbox', { name: 'Titre de la carte' }).hover();
  await page.waitForTimeout(200);
  const card = await gap();
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Ajouter une liste' }).click();
  expect(await gap()).toBe(card);
  expect(card).toBe(8);
});

test('draws each list’s slab 16 × 12, open or collapsed', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);
  const size = async () => {
    const box = (await list(page, 'À faire')
      .locator('.list-slab')
      .first()
      .boundingBox())!;
    return [box.width, box.height];
  };
  expect(await size()).toEqual([16, 12]);
  await page.getByRole('button', { name: 'Replier la liste À faire' }).click();
  await expect(
    page.getByRole('button', { name: 'Déplier la liste À faire' }),
  ).toBeVisible();
  expect(await size()).toEqual([16, 12]);
});
