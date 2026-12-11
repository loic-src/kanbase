import { expect, test, type Locator, type Page } from '@playwright/test';
import { appPage, signUp } from './support';

async function createBoard(page: Page, title: string): Promise<string> {
  const response = await page.request.post('/api/boards', {
    data: { title, locale: 'fr' },
  });
  expect(response.ok()).toBe(true);
  return ((await response.json()) as { id: string }).id;
}

const sidebar = (page: Page) =>
  page.getByRole('navigation', { name: 'Navigation' });

/** Its slide (and its content's fade) over. */
const settled = (nav: Locator) =>
  nav.evaluate((element) =>
    Promise.all(
      element.getAnimations({ subtree: true }).map((a) => a.finished),
    ),
  );

/** The sidebar's width, read while it changes. */
const widthNow = (nav: Locator) =>
  nav.evaluate((element) => element.getBoundingClientRect().width);

/** The sidebar's widths, frame by frame, while `act` runs and it settles. */
async function widthsDuring(nav: Locator, act: () => Promise<void>) {
  await nav.evaluate((element) => {
    const widths: number[] = [];
    (window as unknown as { widths: number[] }).widths = widths;
    const start = performance.now();
    const tick = () => {
      widths.push(Math.round(element.getBoundingClientRect().width));
      if (performance.now() - start < 1000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await act();
  await settled(nav);
  return nav.evaluate(() =>
    (window as unknown as { widths: number[] }).widths.slice(),
  );
}

const between = (widths: number[]) =>
  widths.some((width) => width > 64 && width < 256);

test('goes from board to board, the open one marked', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Comptabilité 2026');
  await createBoard(page, 'Site du studio photo');
  await page.reload();

  const nav = sidebar(page);
  const home = nav.getByRole('link', { name: /^Mes tableaux/ });
  await expect(home).toHaveAttribute('aria-current', 'page');
  await expect(home).toContainText('2');
  // In the order of « Mes tableaux »: newest first.
  await expect(nav.getByRole('list').getByRole('link')).toHaveText([
    'Site du studio photo',
    'Comptabilité 2026',
  ]);

  await nav.getByRole('link', { name: 'Comptabilité 2026' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptabilité 2026' }),
  ).toBeVisible();
  await expect(
    nav.getByRole('link', { name: 'Comptabilité 2026' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(home).not.toHaveAttribute('aria-current', 'page');

  // A board created from the sidebar shows up there.
  await nav.getByRole('button', { name: 'Nouveau tableau' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouveau tableau' });
  await dialog.getByLabel('Titre').fill('Prospection T1');
  await dialog.getByRole('button', { name: 'Créer le tableau' }).click();
  await expect(dialog).toBeHidden();
  await expect(nav.getByRole('link', { name: 'Prospection T1' })).toBeVisible();
  await expect(
    nav.getByRole('button', { name: 'Nouveau tableau' }),
  ).toBeFocused();
});

test('searches the boards by title', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Comptabilité 2026');
  await createBoard(page, 'Site du studio photo');
  await page.reload();

  const nav = sidebar(page);
  await nav.getByRole('button', { name: 'Rechercher un tableau' }).click();
  const field = nav.getByRole('searchbox', { name: 'Rechercher un tableau' });
  await expect(field).toBeFocused();
  await field.fill('compta');
  await expect(nav.getByRole('list').getByRole('link')).toHaveText([
    'Comptabilité 2026',
  ]);
  // The text searched is marked, as on « Mes tableaux ».
  await expect(nav.locator('mark')).toHaveText('Compta');
  await field.fill('zzz');
  await expect(nav.getByText('Aucun tableau')).toBeVisible();
  await field.press('Escape');
  await expect(field).toBeHidden();
  await expect(nav.getByRole('list').getByRole('link')).toHaveCount(2);
});

test('collapses into a rail of badges, and stays so after a reload', async ({
  page,
}) => {
  await signUp(page);
  await createBoard(page, 'Comptabilité 2026');
  const id = await createBoard(page, 'Site du studio photo');
  await page.goto(`/boards/${id}`);

  await sidebar(page)
    .getByRole('button', { name: 'Replier la barre latérale' })
    .click();
  const expand = sidebar(page).getByRole('button', {
    name: 'Déplier la barre latérale',
  });
  await expect(expand).toBeFocused();
  // A 64 px rail once it has slid in; the page takes the rest.
  await settled(sidebar(page));
  expect((await sidebar(page).boundingBox())?.width).toBe(64);
  expect((await appPage(page).boundingBox())?.x).toBe(64);
  const badges = sidebar(page).getByRole('list').getByRole('link');
  await expect(badges).toHaveText(['SS', 'CO']);
  await expect(badges.first()).toHaveAttribute('aria-current', 'page');

  // A badge's title shows on hover, and the badge opens its board.
  const compta = sidebar(page).getByRole('link', {
    name: 'Comptabilité 2026',
  });
  await compta.hover();
  await expect(
    page.getByRole('tooltip', { name: 'Comptabilité 2026' }),
  ).toBeVisible();
  await compta.click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Comptabilité 2026' }),
  ).toBeVisible();
  await expect(compta).toHaveAttribute('aria-current', 'page');

  await page.reload();
  await expect(expand).toBeVisible();
  await expand.click();
  await expect(
    sidebar(page).getByRole('link', { name: /^Mes tableaux/ }),
  ).toBeVisible();
  await settled(sidebar(page));
  expect((await sidebar(page).boundingBox())?.width).toBe(256);
});

test('keeps the account in sight in a rail of many boards', async ({
  page,
}) => {
  await signUp(page);
  for (let n = 1; n <= 25; n++) await createBoard(page, `Tableau ${n}`);
  await page.goto('/boards');
  await sidebar(page)
    .getByRole('button', { name: 'Replier la barre latérale' })
    .click();

  const list = sidebar(page).getByRole('list');
  await expect(list.getByRole('link')).toHaveCount(25);
  await expect(
    sidebar(page).getByRole('button', { name: /^Compte de/ }),
  ).toBeInViewport();
  // The badges scroll inside the rail, not the page.
  expect(
    await list.evaluate(
      (element) => element.scrollHeight > element.clientHeight,
    ),
  ).toBe(true);
  await list.getByRole('link', { name: 'Tableau 1', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Tableau 1' }),
  ).toBeVisible();
});

test('slides between the panel and the rail, not on load', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Site du studio photo');
  await page.reload();
  const nav = sidebar(page);
  // Shown as it was left, without sliding.
  expect(await nav.evaluate((element) => element.getAnimations().length)).toBe(
    0,
  );

  const collapsing = await widthsDuring(nav, () =>
    nav.getByRole('button', { name: 'Replier la barre latérale' }).click(),
  );
  expect(between(collapsing)).toBe(true);
  expect(await widthNow(nav)).toBe(64);

  const expanding = await widthsDuring(nav, () =>
    nav.getByRole('button', { name: 'Déplier la barre latérale' }).click(),
  );
  expect(between(expanding)).toBe(true);
  expect(await widthNow(nav)).toBe(256);

  // Collapsed and reloaded: the rail at once.
  await page.reload();
  await nav.getByRole('button', { name: 'Replier la barre latérale' }).click();
  await settled(nav);
  await page.reload();
  await expect(
    nav.getByRole('button', { name: 'Déplier la barre latérale' }),
  ).toBeVisible();
  expect(await nav.evaluate((element) => element.getAnimations().length)).toBe(
    0,
  );
});

test('glides the tiles of « Mes tableaux » to their new row as it slides', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signUp(page);
  for (const title of ['Un', 'Deux', 'Trois', 'Quatre'])
    await createBoard(page, title);
  await page.reload();
  const tiles = appPage(page).getByRole('list').getByRole('listitem');
  // Three columns beside the panel, four beside the rail.
  const first = tiles.first();
  const last = tiles.last();
  expect((await last.boundingBox())!.y).toBeGreaterThan(
    (await first.boundingBox())!.y,
  );

  // Where the last tile is drawn, frame by frame: it never jumps.
  await last.evaluate((tile) => {
    const steps: { x: number; y: number }[] = [];
    (window as unknown as { steps: typeof steps }).steps = steps;
    const start = performance.now();
    // Read once the frame is drawn: a ResizeObserver, which starts the
    // glide, runs after requestAnimationFrame in the same frame.
    const tick = () =>
      setTimeout(() => {
        const { x, y } = tile.getBoundingClientRect();
        steps.push({ x, y });
        if (performance.now() - start < 1000) requestAnimationFrame(tick);
      });
    requestAnimationFrame(tick);
  });
  await sidebar(page)
    .getByRole('button', { name: 'Replier la barre latérale' })
    .click();
  await settled(sidebar(page));
  await page.waitForTimeout(400);
  const steps = await page.evaluate(
    () => (window as unknown as { steps: { x: number; y: number }[] }).steps,
  );
  expect((await last.boundingBox())!.y).toBe((await first.boundingBox())!.y);
  const jumps = steps
    .slice(1)
    .map((step, index) =>
      Math.hypot(step.x - steps[index]!.x, step.y - steps[index]!.y),
    );
  // A row is about 130 px high and a column 270 px wide: a glide of 200 ms
  // moves less than either in one frame.
  expect(Math.max(...jumps)).toBeLessThan(120);
});

test('switches at once when less motion is asked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signUp(page);
  await page.reload();
  const nav = sidebar(page);
  const widths = await widthsDuring(nav, () =>
    nav.getByRole('button', { name: 'Replier la barre latérale' }).click(),
  );
  expect(between(widths)).toBe(false);
  expect(await widthNow(nav)).toBe(64);
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('opens the sidebar as a menu, closed once a board is chosen', async ({
    page,
  }) => {
    await signUp(page);
    await createBoard(page, 'Site du studio photo');
    await page.reload();

    await expect(sidebar(page)).toBeHidden();
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Site du studio photo' }).click();
    await expect(menu).toBeHidden();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Site du studio photo' }),
    ).toBeVisible();
    // Nothing wider than the phone.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});
