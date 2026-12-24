import { expect, test, type Locator, type Page } from '@playwright/test';
import { appPage, signUp } from './support';

async function createBoard(page: Page, title: string): Promise<string> {
  const response = await page.request.post('/api/boards', {
    data: { title, locale: 'en' },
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
  await createBoard(page, 'Accounts 2026');
  await createBoard(page, 'Photo studio website');
  await page.reload();

  const nav = sidebar(page);
  const home = nav.getByRole('link', { name: /^My boards/ });
  await expect(home).toHaveAttribute('aria-current', 'page');
  await expect(home).toContainText('2');
  // In the order of "My boards": newest first.
  await expect(nav.getByRole('list').getByRole('link')).toHaveText([
    'Photo studio website',
    'Accounts 2026',
  ]);

  await nav.getByRole('link', { name: 'Accounts 2026' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Accounts 2026' }),
  ).toBeVisible();
  await expect(
    nav.getByRole('link', { name: 'Accounts 2026' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(home).not.toHaveAttribute('aria-current', 'page');

  // A board created from the sidebar shows up there.
  await nav.getByRole('button', { name: 'New board' }).click();
  const dialog = page.getByRole('dialog', { name: 'New board' });
  await dialog.getByLabel('Title').fill('Q1 prospecting');
  await dialog.getByRole('button', { name: 'Create board' }).click();
  await expect(dialog).toBeHidden();
  await expect(nav.getByRole('link', { name: 'Q1 prospecting' })).toBeVisible();
  await expect(nav.getByRole('button', { name: 'New board' })).toBeFocused();
});

test('searches the boards by title', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Accounts 2026');
  await createBoard(page, 'Photo studio website');
  await page.reload();

  const nav = sidebar(page);
  await nav.getByRole('button', { name: 'Search for a board' }).click();
  const field = nav.getByRole('searchbox', { name: 'Search for a board' });
  await expect(field).toBeFocused();
  await field.fill('accounts');
  await expect(nav.getByRole('list').getByRole('link')).toHaveText([
    'Accounts 2026',
  ]);
  // The text searched is marked, as on "My boards".
  await expect(nav.locator('mark')).toHaveText('Accounts');
  await field.fill('zzz');
  await expect(nav.getByText('No board')).toBeVisible();
  await field.press('Escape');
  await expect(field).toBeHidden();
  await expect(nav.getByRole('list').getByRole('link')).toHaveCount(2);
});

test('collapses into a rail of badges, and stays so after a reload', async ({
  page,
}) => {
  await signUp(page);
  await createBoard(page, 'Accounts 2026');
  const id = await createBoard(page, 'Photo studio website');
  await page.goto(`/boards/${id}`);

  await sidebar(page)
    .getByRole('button', { name: 'Collapse the sidebar' })
    .click();
  const expand = sidebar(page).getByRole('button', {
    name: 'Expand the sidebar',
  });
  await expect(expand).toBeFocused();
  // A 64 px rail once it has slid in; the page takes the rest.
  await settled(sidebar(page));
  expect((await sidebar(page).boundingBox())?.width).toBe(64);
  expect((await appPage(page).boundingBox())?.x).toBe(64);
  const badges = sidebar(page).getByRole('list').getByRole('link');
  await expect(badges).toHaveText(['PS', 'AC']);
  await expect(badges.first()).toHaveAttribute('aria-current', 'page');

  // A badge's title shows on hover, and the badge opens its board.
  const accounts = sidebar(page).getByRole('link', {
    name: 'Accounts 2026',
  });
  await accounts.hover();
  await expect(
    page.getByRole('tooltip', { name: 'Accounts 2026' }),
  ).toBeVisible();
  await accounts.click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Accounts 2026' }),
  ).toBeVisible();
  await expect(accounts).toHaveAttribute('aria-current', 'page');

  await page.reload();
  await expect(expand).toBeVisible();
  await expand.click();
  await expect(
    sidebar(page).getByRole('link', { name: /^My boards/ }),
  ).toBeVisible();
  await settled(sidebar(page));
  expect((await sidebar(page).boundingBox())?.width).toBe(256);
});

test('keeps the account in sight in a rail of many boards', async ({
  page,
}) => {
  await signUp(page);
  for (let n = 1; n <= 25; n++) await createBoard(page, `Board ${n}`);
  await page.goto('/boards');
  await sidebar(page)
    .getByRole('button', { name: 'Collapse the sidebar' })
    .click();

  const list = sidebar(page).getByRole('list');
  await expect(list.getByRole('link')).toHaveCount(25);
  await expect(
    sidebar(page).getByRole('button', { name: /^Account of/ }),
  ).toBeInViewport();
  // The badges scroll inside the rail, not the page.
  expect(
    await list.evaluate(
      (element) => element.scrollHeight > element.clientHeight,
    ),
  ).toBe(true);
  await list.getByRole('link', { name: 'Board 1', exact: true }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Board 1' }),
  ).toBeVisible();
});

test('slides between the panel and the rail, not on load', async ({ page }) => {
  await signUp(page);
  await createBoard(page, 'Photo studio website');
  await page.reload();
  const nav = sidebar(page);
  // Shown as it was left, without sliding.
  expect(await nav.evaluate((element) => element.getAnimations().length)).toBe(
    0,
  );

  const collapsing = await widthsDuring(nav, () =>
    nav.getByRole('button', { name: 'Collapse the sidebar' }).click(),
  );
  expect(between(collapsing)).toBe(true);
  expect(await widthNow(nav)).toBe(64);

  const expanding = await widthsDuring(nav, () =>
    nav.getByRole('button', { name: 'Expand the sidebar' }).click(),
  );
  expect(between(expanding)).toBe(true);
  expect(await widthNow(nav)).toBe(256);

  // Collapsed and reloaded: the rail at once.
  await page.reload();
  await nav.getByRole('button', { name: 'Collapse the sidebar' }).click();
  await settled(nav);
  await page.reload();
  await expect(
    nav.getByRole('button', { name: 'Expand the sidebar' }),
  ).toBeVisible();
  expect(await nav.evaluate((element) => element.getAnimations().length)).toBe(
    0,
  );
});

/**
 * The longest move (place or width) a tile of `grid` makes from one drawn
 * frame to the next while `act` runs and the sidebar settles.
 */
async function longestTileStep(
  page: Page,
  grid: Locator,
  act: () => Promise<void>,
) {
  await grid.evaluate((list) => {
    const frames: { x: number; y: number; width: number }[][] = [];
    (window as unknown as { frames: typeof frames }).frames = frames;
    const start = performance.now();
    // Read once the frame is drawn: a ResizeObserver, which starts the
    // glide, runs after requestAnimationFrame in the same frame.
    const tick = () =>
      setTimeout(() => {
        frames.push(
          [...list.children].map((tile) => {
            const { x, y, width } = tile.getBoundingClientRect();
            return { x, y, width };
          }),
        );
        if (performance.now() - start < 1000) requestAnimationFrame(tick);
      });
    requestAnimationFrame(tick);
  });
  await act();
  await settled(sidebar(page));
  await page.waitForTimeout(800);
  const frames = await page.evaluate(
    () =>
      (
        window as unknown as {
          frames: { x: number; y: number; width: number }[][];
        }
      ).frames,
  );
  return {
    place: Math.max(
      ...frames
        .slice(1)
        .flatMap((tiles, index) =>
          tiles.map((tile, n) =>
            Math.hypot(
              tile.x - frames[index]![n]!.x,
              tile.y - frames[index]![n]!.y,
            ),
          ),
        ),
    ),
    width: Math.max(
      ...frames
        .slice(1)
        .flatMap((tiles, index) =>
          tiles.map((tile, n) =>
            Math.abs(tile.width - frames[index]![n]!.width),
          ),
        ),
    ),
  };
}

for (const { width, titles, rows } of [
  // Three columns beside the panel, four beside the rail: two rows each.
  { width: 1280, titles: ['One', 'Two', 'Three', 'Four', 'Five'], rows: 2 },
  // Four columns, then five: one row, the tiles narrower.
  { width: 1512, titles: ['One', 'Two', 'Three', 'Four'], rows: 1 },
])
  test(`glides the tiles of “My boards” to their new place as it slides (${width} px, ${titles.length} boards)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await signUp(page);
    for (const title of titles) await createBoard(page, title);
    await page.reload();
    const grid = appPage(page).getByRole('list');
    const tiles = grid.getByRole('listitem');
    await expect(tiles).toHaveCount(titles.length);
    const rowCount = async () =>
      new Set(
        await tiles.evaluateAll((all) =>
          all.map((tile) => tile.getBoundingClientRect().y),
        ),
      ).size;
    expect(await rowCount()).toBe(rows);
    const nav = sidebar(page);

    // A column is about 270 px wide and a row 130 px high: a glide of
    // 200 ms moves less than either in one frame, and the sidebar, sliding
    // 192 px, stretches a tile by less than 30 px a frame.
    for (const button of ['Collapse the sidebar', 'Expand the sidebar']) {
      const step = await longestTileStep(page, grid, () =>
        nav.getByRole('button', { name: button }).click(),
      );
      expect(step.place, button).toBeLessThan(120);
      expect(step.width, button).toBeLessThan(30);
    }
    expect(await rowCount()).toBe(rows);
  });

test('keeps the page headers as they are while it slides', async ({ page }) => {
  // Between 1088 and 1280 px, the page is narrower than 1024 px beside the
  // panel and wider beside the rail.
  await page.setViewportSize({ width: 1152, height: 800 });
  await signUp(page);
  const id = await createBoard(page, 'Photo studio website');
  const nav = sidebar(page);
  const header = appPage(page).locator('h1').locator('xpath=../..');
  for (const path of ['/boards', `/boards/${id}`]) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const open = (await header.boundingBox())!.height;
    await nav.getByRole('button', { name: 'Collapse the sidebar' }).click();
    await settled(nav);
    expect((await header.boundingBox())!.height, path).toBe(open);
    await nav.getByRole('button', { name: 'Expand the sidebar' }).click();
    await settled(nav);
    expect((await header.boundingBox())!.height, path).toBe(open);
  }
});

test('switches at once when less motion is asked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signUp(page);
  await page.reload();
  const nav = sidebar(page);
  const widths = await widthsDuring(nav, () =>
    nav.getByRole('button', { name: 'Collapse the sidebar' }).click(),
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
    await createBoard(page, 'Photo studio website');
    await page.reload();

    await expect(sidebar(page)).toBeHidden();
    await page.getByRole('button', { name: 'Open the menu' }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Photo studio website' }).click();
    await expect(menu).toBeHidden();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Photo studio website' }),
    ).toBeVisible();
    // Nothing wider than the phone.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  });
});
