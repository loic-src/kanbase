import type { BoardDetail } from '@kanbase/shared';
import { expect, test, type Page } from '@playwright/test';
import { appPage, openAccountMenu, signUp } from './support';

test('creates a first board, with its description', async ({ page }) => {
  await signUp(page);
  await expect(
    page.getByRole('heading', { name: 'Créez votre premier tableau' }),
  ).toBeVisible();

  await appPage(page)
    .getByRole('button', { name: 'Nouveau tableau' })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau tableau' });
  await dialog.getByLabel('Titre').fill('Comptabilité 2026');
  await dialog.getByLabel(/Description/).fill('Factures et notes de frais.');
  await dialog.getByRole('button', { name: 'Créer le tableau' }).click();

  await expect(dialog).toBeHidden();
  const tile = page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ hasText: 'Comptabilité 2026' });
  await expect(tile).toContainText('Créé le');
  await expect(tile).toContainText('Factures et notes de frais.');

  await page.reload();
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Comptabilité 2026' }),
  ).toBeVisible();
});

test('creates a board in the colour chosen, then shows it checked', async ({
  page,
}) => {
  await signUp(page);
  await appPage(page)
    .getByRole('button', { name: 'Nouveau tableau' })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau tableau' });
  await expect(dialog.getByRole('radio', { name: 'Turquoise' })).toBeChecked();
  await dialog.getByLabel('Titre').fill('Mariage');
  await dialog.getByRole('radio', { name: 'Rose' }).check();
  await dialog.getByRole('button', { name: 'Créer le tableau' }).click();
  await expect(dialog).toBeHidden();
  await expect(tile(page, 'Mariage')).toHaveAttribute('style', /--board-7/);

  await page
    .getByRole('button', { name: 'Actions du tableau Mariage' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier…' }).click();
  const edit = page.getByRole('dialog', { name: 'Modifier le tableau' });
  await expect(edit.getByRole('radio', { name: 'Rose' })).toBeChecked();
  await edit.getByRole('button', { name: 'Annuler' }).click();

  // The next board is offered the colour after pink.
  await appPage(page)
    .getByRole('button', { name: 'Nouveau tableau' })
    .first()
    .click();
  await expect(
    page
      .getByRole('dialog', { name: 'Nouveau tableau' })
      .getByRole('radio', { name: 'Gris' }),
  ).toBeChecked();
});

test('keeps a long title inside its tile', async ({ page }) => {
  await signUp(page);
  const title = 'a'.repeat(100);
  await appPage(page)
    .getByRole('button', { name: 'Nouveau tableau' })
    .first()
    .click();
  await page.getByLabel('Titre').fill(title);
  await page.getByRole('button', { name: 'Créer le tableau' }).click();

  const tile = page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ hasText: title });
  const grid = page.getByRole('main').getByRole('list');
  const tileBox = await tile.boundingBox();
  const gridBox = await grid.boundingBox();
  expect(tileBox!.width).toBeLessThanOrEqual(gridBox!.width);
  const scrolls = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(scrolls).toBe(false);
});

test('switches to the dark theme from the account menu', async ({ page }) => {
  await signUp(page);
  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitemradio', { name: 'Sombre' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a board created in English has English lists', async ({ page }) => {
  await signUp(page);
  await expect(page).toHaveTitle('Mes tableaux · Kanbase');
  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: /Langue/ }).click();
  await menu.getByRole('menuitemradio', { name: 'English' }).click();
  await page.keyboard.press('Escape');
  // The tab follows the language (the server render is refreshed).
  await expect(page).toHaveTitle('My boards · Kanbase');

  await appPage(page)
    .getByRole('button', { name: 'New board' })
    .first()
    .click();
  await page.getByLabel('Title').fill('Launch');
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/boards') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Create board' }).click();
  const { id } = (await (await created).json()) as { id: string };

  const board = (await (
    await page.request.get(`/api/boards/${id}`)
  ).json()) as BoardDetail;
  expect(board.lists.map((list) => list.title)).toEqual([
    'To do',
    'In progress',
    'Done',
  ]);
});

/** Creates a board through the API, as the signed-in page would. */
async function createBoard(
  page: Page,
  title: string,
  description?: string,
): Promise<void> {
  const response = await page.request.post('/api/boards', {
    data: { title, ...(description && { description }), locale: 'fr' },
  });
  expect(response.ok()).toBe(true);
}

const tile = (page: Page, title: string) =>
  page.getByRole('main').getByRole('listitem').filter({ hasText: title });

test('edits a board from its tile', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Comptabilité 2026', 'Factures.');
  await page.reload();

  await page
    .getByRole('button', { name: 'Actions du tableau Comptabilité 2026' })
    .click();
  await page.getByRole('menuitem', { name: 'Modifier…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Modifier le tableau' });
  await expect(dialog.getByLabel('Titre')).toBeFocused();
  await dialog.getByLabel('Titre').fill('Compta 2027');
  await dialog.getByLabel(/Description/).fill('');
  await dialog.getByRole('button', { name: 'Enregistrer' }).click();

  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Actions du tableau Compta 2027' }),
  ).toBeFocused();
  await page.reload();
  await expect(tile(page, 'Compta 2027')).not.toContainText('Factures.');
});

test('deletes a board after confirming', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Brouillon');
  await createBoard(page, 'Comptabilité 2026');
  await page.reload();

  await page
    .getByRole('button', { name: 'Actions du tableau Brouillon' })
    .click();
  await page.getByRole('menuitem', { name: 'Supprimer' }).click();
  const dialog = page.getByRole('alertdialog', {
    name: 'Supprimer le tableau ?',
  });
  await expect(dialog).toContainText('«\u00a0Brouillon\u00a0» sera supprimé');
  await dialog.getByRole('button', { name: 'Supprimer le tableau' }).click();

  await expect(dialog).toBeHidden();
  await expect(tile(page, 'Brouillon')).toHaveCount(0);
  await expect(
    appPage(page).getByRole('button', { name: 'Nouveau tableau' }),
  ).toBeFocused();
  // Radix menu + dialog: the page must take clicks again once both are gone.
  await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none');
  await page.reload();
  await expect(tile(page, 'Brouillon')).toHaveCount(0);
  await expect(tile(page, 'Comptabilité 2026')).toHaveCount(1);
});

test('searches and sorts the boards, keeping the sort', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Site du studio');
  await createBoard(page, 'Comptabilité 2026', 'Factures et notes de frais.');
  await createBoard(page, 'Atelier');
  await page.reload();
  const titles = page.getByRole('main').getByRole('list').getByRole('link');

  await page
    .getByRole('searchbox', { name: 'Rechercher un tableau' })
    .fill('compta');
  await expect(titles).toHaveText(['Comptabilité 2026']);
  await expect(page.getByText('1 sur 3')).toBeVisible();

  await page.getByRole('searchbox').fill('devis');
  await expect(
    page.getByRole('heading', {
      name: 'Aucun tableau ne correspond à «\u00a0devis\u00a0»',
    }),
  ).toBeVisible();
  await page.getByRole('searchbox').press('Escape');
  await expect(titles).toHaveCount(3);

  await page.getByRole('button', { name: /Trier/ }).click();
  await page.getByRole('menuitemradio', { name: 'Nom (A → Z)' }).click();
  await expect(titles).toHaveText([
    'Atelier',
    'Comptabilité 2026',
    'Site du studio',
  ]);
  await page.reload();
  await expect(titles).toHaveText([
    'Atelier',
    'Comptabilité 2026',
    'Site du studio',
  ]);
});

// 1024 px of page beside the 256 px sidebar.
test.describe('from 1024 px', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const language of ['Français', 'English'] as const) {
    test(`keeps the header on one line, sorted by name (${language})`, async ({
      page,
    }) => {
      await signUp(page);
      await createBoard(page, 'Comptabilité 2026');
      if (language === 'English') {
        const menu = await openAccountMenu(page);
        await menu.getByRole('menuitem', { name: /Langue/ }).click();
        await menu.getByRole('menuitemradio', { name: 'English' }).click();
      }
      await page.evaluate(() =>
        localStorage.setItem('kanbase-boards-sort', 'name'),
      );
      await page.reload();
      const title = (await page
        .getByRole('heading', { level: 1 })
        .boundingBox())!;
      for (const control of [
        page.getByRole('searchbox'),
        page.getByRole('button', { name: /(Trier|Sort)/ }),
        appPage(page).getByRole('button', {
          name: /(Nouveau tableau|New board)/,
        }),
      ]) {
        const box = (await control.boundingBox())!;
        expect(box.y).toBeLessThan(title.y + title.height);
      }
    });
  }
});

test.describe('on a narrow window', () => {
  test.use({ viewport: { width: 900, height: 800 } });

  test('keeps Nouveau tableau beside the title, the search below', async ({
    page,
  }) => {
    await signUp(page);
    await createBoard(page, 'Comptabilité 2026');
    await page.reload();
    const title = (await page
      .getByRole('heading', { name: 'Mes tableaux' })
      .boundingBox())!;
    const button = (await appPage(page)
      .getByRole('button', { name: 'Nouveau tableau' })
      .boundingBox())!;
    const search = (await page.getByRole('searchbox').boundingBox())!;
    // Same row: their vertical ranges overlap.
    expect(button.y).toBeLessThan(title.y + title.height);
    expect(search.y).toBeGreaterThan(button.y + button.height);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('keeps the title on one line', async ({ page }) => {
    await signUp(page);
    const title = page.getByRole('heading', { name: 'Mes tableaux' });
    // One line of text: the 30 px line height.
    expect((await title.boundingBox())!.height).toBeLessThanOrEqual(30);
  });

  test('puts the search under the title, on the whole width', async ({
    page,
  }) => {
    await signUp(page);
    await createBoard(page, 'Comptabilité 2026');
    await page.reload();
    const search = page.getByRole('searchbox');
    const box = (await search.boundingBox())!;
    const title = (await page
      .getByRole('heading', { name: 'Mes tableaux' })
      .boundingBox())!;
    expect(box.y).toBeGreaterThan(title.y + title.height);
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(scrolls).toBe(false);
  });
});
