import type { BoardDetail } from '@kanbase/shared';
import { expect, test } from '@playwright/test';
import { openAccountMenu, signUp } from './support';

test('creates a first board, with its icon and description', async ({
  page,
}) => {
  await signUp(page);
  await expect(
    page.getByRole('heading', { name: 'Créez votre premier tableau' }),
  ).toBeVisible();

  await page.getByRole('button', { name: 'Nouveau tableau' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau tableau' });
  await dialog.getByRole('button', { name: /Icône : Tableau/ }).click();
  await page.getByRole('radio', { name: 'Facture' }).click();
  await dialog.getByLabel('Titre du tableau').fill('Comptabilité 2026');
  await dialog.getByLabel(/Description/).fill('Factures et notes de frais.');
  await dialog.getByRole('button', { name: 'Créer le tableau' }).click();

  await expect(dialog).toBeHidden();
  const tile = page
    .getByRole('listitem')
    .filter({ hasText: 'Comptabilité 2026' });
  await expect(tile).toContainText('Créé le');
  await expect(tile).toContainText('Factures et notes de frais.');

  await page.reload();
  await expect(
    page.getByRole('link', { name: 'Comptabilité 2026' }),
  ).toBeVisible();
});

test('keeps a long title inside its tile', async ({ page }) => {
  await signUp(page);
  const title = 'a'.repeat(100);
  await page.getByRole('button', { name: 'Nouveau tableau' }).first().click();
  await page.getByLabel('Titre du tableau').fill(title);
  await page.getByRole('button', { name: 'Créer le tableau' }).click();

  const tile = page.getByRole('listitem').filter({ hasText: title });
  const grid = page.getByRole('list');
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
  const menu = await openAccountMenu(page);
  await menu.getByRole('menuitem', { name: /Langue/ }).click();
  await menu.getByRole('menuitemradio', { name: 'English' }).click();
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'New board' }).first().click();
  await page.getByLabel('Board title').fill('Launch');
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

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('keeps the title on one line and the icon picker inside the dialog', async ({
    page,
  }) => {
    await signUp(page);
    const title = page.getByRole('heading', { name: 'Mes tableaux' });
    // One line of text: the 30 px line height.
    expect((await title.boundingBox())!.height).toBeLessThanOrEqual(30);

    await page.getByRole('button', { name: 'Nouveau tableau' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nouveau tableau' });
    await dialog.getByRole('button', { name: /Icône : Tableau/ }).click();
    const picker = page.getByRole('dialog', { name: 'Icône du tableau' });
    const box = (await dialog.boundingBox())!;
    // Measured once its opening zoom is over.
    await picker.evaluate((element) =>
      Promise.all(
        element.getAnimations().map((animation) => animation.finished),
      ),
    );
    const panel = (await picker.boundingBox())!;
    expect(panel.x + panel.width).toBeLessThanOrEqual(box.x + box.width);
  });
});

test.describe('on a short screen', () => {
  test.use({ viewport: { width: 390, height: 560 } });

  test('keeps the icon picker on screen, scrolling its icons', async ({
    page,
  }) => {
    await signUp(page);
    await page.getByRole('button', { name: 'Nouveau tableau' }).first().click();
    await page.getByRole('button', { name: /Icône : Tableau/ }).click();
    const picker = page.getByRole('dialog', { name: 'Icône du tableau' });
    await picker.evaluate((element) =>
      Promise.all(
        element.getAnimations().map((animation) => animation.finished),
      ),
    );
    const panel = (await picker.boundingBox())!;
    expect(panel.y).toBeGreaterThanOrEqual(0);
    expect(panel.y + panel.height).toBeLessThanOrEqual(560);

    // The last icon is reached by scrolling the panel.
    const gift = page.getByRole('radio', { name: 'Événement' });
    await gift.scrollIntoViewIfNeeded();
    await gift.click();
    await expect(
      page.getByRole('button', { name: /Icône : Événement/ }),
    ).toBeVisible();
  });
});

test.describe('on a narrow screen', () => {
  test.use({ viewport: { width: 300, height: 700 } });

  test('fits the icon picker to the width, with fewer icons per row', async ({
    page,
  }) => {
    await signUp(page);
    await page.getByRole('button', { name: 'Nouveau tableau' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Nouveau tableau' });
    await dialog.getByRole('button', { name: /Icône : Tableau/ }).click();
    const picker = page.getByRole('dialog', { name: 'Icône du tableau' });
    await picker.evaluate((element) =>
      Promise.all(
        element.getAnimations().map((animation) => animation.finished),
      ),
    );
    const panel = (await picker.boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(16);
    expect(panel.x + panel.width).toBeLessThanOrEqual(300 - 16);

    // Every icon of a row is inside the panel.
    const mail = (await page
      .getByRole('radio', { name: 'E-mail' })
      .boundingBox())!;
    expect(mail.x + mail.width).toBeLessThanOrEqual(panel.x + panel.width);

    // Down goes to the icon right below.
    const briefcase = page.getByRole('radio', { name: 'Mallette' });
    await briefcase.focus();
    await page.keyboard.press('ArrowDown');
    const below = (await page.evaluate(() =>
      document.activeElement!.getBoundingClientRect().toJSON(),
    )) as DOMRect;
    expect(below.x).toBe((await briefcase.boundingBox())!.x);
    expect(below.y).toBeGreaterThan((await briefcase.boundingBox())!.y);
  });
});
