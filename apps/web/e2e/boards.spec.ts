import type { BoardDetail } from '@kanbase/shared';
import { expect, test, type Page } from '@playwright/test';
import { appPage, openAccountMenu, signUp } from './support';

test('creates a first board, with its description', async ({ page }) => {
  await signUp(page);
  await expect(
    page.getByRole('heading', { name: 'Create your first board' }),
  ).toBeVisible();

  await appPage(page)
    .getByRole('button', { name: 'New board' })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'New board' });
  await dialog.getByLabel('Title').fill('Accounts 2026');
  await dialog.getByLabel(/Description/).fill('Invoices and expenses.');
  await dialog.getByRole('button', { name: 'Create board' }).click();

  await expect(dialog).toBeHidden();
  const tile = page
    .getByRole('main')
    .getByRole('listitem')
    .filter({ hasText: 'Accounts 2026' });
  await expect(tile).toContainText('Created on');
  await expect(tile).toContainText('Invoices and expenses.');

  await page.reload();
  await expect(
    page.getByRole('main').getByRole('link', { name: 'Accounts 2026' }),
  ).toBeVisible();
});

test('creates a board in the color chosen, then shows it checked', async ({
  page,
}) => {
  await signUp(page);
  await appPage(page)
    .getByRole('button', { name: 'New board' })
    .first()
    .click();
  const dialog = page.getByRole('dialog', { name: 'New board' });
  await expect(dialog.getByRole('radio', { name: 'Turquoise' })).toBeChecked();
  await dialog.getByLabel('Title').fill('Wedding');
  await dialog.getByRole('radio', { name: 'Pink' }).check();
  await dialog.getByRole('button', { name: 'Create board' }).click();
  await expect(dialog).toBeHidden();
  await expect(tile(page, 'Wedding')).toHaveAttribute('style', /--board-7/);

  await page.getByRole('button', { name: 'Actions for board Wedding' }).click();
  await page.getByRole('menuitem', { name: 'Edit…' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit board' });
  await expect(edit.getByRole('radio', { name: 'Pink' })).toBeChecked();
  await edit.getByRole('button', { name: 'Cancel' }).click();

  // The next board is offered the color after pink.
  await appPage(page)
    .getByRole('button', { name: 'New board' })
    .first()
    .click();
  await expect(
    page
      .getByRole('dialog', { name: 'New board' })
      .getByRole('radio', { name: 'Gray' }),
  ).toBeChecked();
});

test('keeps a long title inside its tile', async ({ page }) => {
  await signUp(page);
  const title = 'a'.repeat(100);
  await appPage(page)
    .getByRole('button', { name: 'New board' })
    .first()
    .click();
  await page.getByLabel('Title').fill(title);
  await page.getByRole('button', { name: 'Create board' }).click();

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
  await menu.getByRole('menuitem', { name: /Theme/ }).click();
  await menu.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('a board created in French has French lists', async ({ page }) => {
  await signUp(page);
  await expect(page).toHaveTitle('My boards · Kanbase');
  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: /Language/ }).click();
  await menu.getByRole('menuitemradio', { name: 'Français' }).click();
  await page.keyboard.press('Escape');
  // The tab follows the language (the server render is refreshed).
  await expect(page).toHaveTitle('Mes tableaux · Kanbase');

  await appPage(page)
    .getByRole('button', { name: 'Nouveau tableau' })
    .first()
    .click();
  await page.getByLabel('Titre').fill('Lancement');
  const created = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/boards') &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Créer le tableau' }).click();
  const { id } = (await (await created).json()) as { id: string };

  const board = (await (
    await page.request.get(`/api/boards/${id}`)
  ).json()) as BoardDetail;
  expect(board.lists.map((list) => list.title)).toEqual([
    'À faire',
    'En cours',
    'Terminé',
  ]);
});

/** Creates a board through the API, as the signed-in page would. */
async function createBoard(
  page: Page,
  title: string,
  description?: string,
): Promise<void> {
  const response = await page.request.post('/api/boards', {
    data: { title, ...(description && { description }), locale: 'en' },
  });
  expect(response.ok()).toBe(true);
}

const tile = (page: Page, title: string) =>
  page.getByRole('main').getByRole('listitem').filter({ hasText: title });

test('edits a board from its tile', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Accounts 2026', 'Invoices.');
  await page.reload();

  await page
    .getByRole('button', { name: 'Actions for board Accounts 2026' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit board' });
  await expect(dialog.getByLabel('Title')).toBeFocused();
  await dialog.getByLabel('Title').fill('Accounts 2027');
  await dialog.getByLabel(/Description/).fill('');
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('button', { name: 'Actions for board Accounts 2027' }),
  ).toBeFocused();
  await page.reload();
  await expect(tile(page, 'Accounts 2027')).not.toContainText('Invoices.');
});

test('deletes a board after confirming', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Draft');
  await createBoard(page, 'Accounts 2026');
  await page.reload();

  await page.getByRole('button', { name: 'Actions for board Draft' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  const dialog = page.getByRole('alertdialog', {
    name: 'Delete board?',
  });
  await expect(dialog).toContainText('“Draft” will be deleted');
  await dialog.getByRole('button', { name: 'Delete board' }).click();

  await expect(dialog).toBeHidden();
  await expect(tile(page, 'Draft')).toHaveCount(0);
  await expect(
    appPage(page).getByRole('button', { name: 'New board' }),
  ).toBeFocused();
  // Radix menu + dialog: the page must take clicks again once both are gone.
  await expect(page.locator('body')).not.toHaveCSS('pointer-events', 'none');
  await page.reload();
  await expect(tile(page, 'Draft')).toHaveCount(0);
  await expect(tile(page, 'Accounts 2026')).toHaveCount(1);
});

test('searches and sorts the boards, keeping the sort', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Studio website');
  await createBoard(page, 'Accounts 2026', 'Invoices and expenses.');
  await createBoard(page, 'Workshop');
  await page.reload();
  const titles = page.getByRole('main').getByRole('list').getByRole('link');

  await page.getByRole('searchbox', { name: 'Search boards' }).fill('accounts');
  await expect(titles).toHaveText(['Accounts 2026']);
  await expect(page.getByText('1 of 3')).toBeVisible();

  await page.getByRole('searchbox').fill('quote');
  await expect(
    page.getByRole('heading', {
      name: 'No board matches “quote”',
    }),
  ).toBeVisible();
  await page.getByRole('searchbox').press('Escape');
  await expect(titles).toHaveCount(3);

  await page.getByRole('button', { name: /Sort:/ }).click();
  await page.getByRole('menuitemradio', { name: 'Name (A → Z)' }).click();
  await expect(titles).toHaveText([
    'Accounts 2026',
    'Studio website',
    'Workshop',
  ]);
  await page.reload();
  await expect(titles).toHaveText([
    'Accounts 2026',
    'Studio website',
    'Workshop',
  ]);
});

// 1024 px of page beside the 256 px sidebar.
test.describe('from 1024 px', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const language of ['English', 'Français'] as const) {
    test(`keeps the header on one line, sorted by name (${language})`, async ({
      page,
    }) => {
      await signUp(page);
      await createBoard(page, 'Accounts 2026');
      if (language === 'Français') {
        const menu = await openAccountMenu(page);
        await menu.getByRole('menuitem', { name: /Language/ }).click();
        await menu.getByRole('menuitemradio', { name: 'Français' }).click();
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

  test('keeps New board beside the title, the search below', async ({
    page,
  }) => {
    await signUp(page);
    await createBoard(page, 'Accounts 2026');
    await page.reload();
    const title = (await page
      .getByRole('heading', { name: 'My boards' })
      .boundingBox())!;
    const button = (await appPage(page)
      .getByRole('button', { name: 'New board' })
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
    const title = page.getByRole('heading', { name: 'My boards' });
    // One line of text: the 30 px line height.
    expect((await title.boundingBox())!.height).toBeLessThanOrEqual(30);
  });

  test('puts the search under the title, on the whole width', async ({
    page,
  }) => {
    await signUp(page);
    await createBoard(page, 'Accounts 2026');
    await page.reload();
    const search = page.getByRole('searchbox');
    const box = (await search.boundingBox())!;
    const title = (await page
      .getByRole('heading', { name: 'My boards' })
      .boundingBox())!;
    expect(box.y).toBeGreaterThan(title.y + title.height);
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(scrolls).toBe(false);
  });
});
