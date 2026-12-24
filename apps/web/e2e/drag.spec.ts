import { expect, test, type Locator, type Page } from '@playwright/test';
import { signUp } from './support';

type Board = { id: string; lists: { id: string; title: string }[] };

/**
 * A board "Launch": "To do" holds One, Two, Three (Two high
 * priority), "In progress" holds Four; opened.
 */
async function openBoard(page: Page) {
  const created = await page.request.post('/api/boards', {
    data: { title: 'Launch', locale: 'en' },
  });
  const { id } = (await created.json()) as { id: string };
  const board = (await (
    await page.request.get(`/api/boards/${id}`)
  ).json()) as Board;
  const [todo, doing] = board.lists;
  const add = async (listId: string, title: string) => {
    const response = await page.request.post('/api/cards', {
      data: { listId, title },
    });
    expect(response.ok()).toBe(true);
    return (await response.json()) as { id: string };
  };
  await add(todo!.id, 'One');
  const two = await add(todo!.id, 'Two');
  await page.request.patch(`/api/cards/${two.id}`, {
    data: { priority: 'HIGH' },
  });
  await add(todo!.id, 'Three');
  await add(doing!.id, 'Four');
  await page.goto(`/boards/${id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Launch' }),
  ).toBeVisible();
}

const list = (page: Page, title: string) =>
  page.getByRole('region', { name: title });
const card = (page: Page, title: string) =>
  page.getByRole('link', { name: title, exact: true });
const cardsOf = (page: Page, title: string) =>
  list(page, title).getByRole('listitem');
const titles = (page: Page) => page.getByRole('heading', { level: 2 });

/** Drags `from` by the pointer onto `to` (its upper or lower part). */
async function drag(
  page: Page,
  from: Locator,
  to: Locator,
  where: 'top' | 'bottom' | 'middle' = 'middle',
) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  const y = { top: 0.25, middle: 0.5, bottom: 0.8 }[where];
  await page.mouse.move(a.x + a.width / 2, a.y + 10);
  await page.mouse.down();
  // dnd-kit starts after 5 px, then follows the pointer in steps.
  await page.mouse.move(a.x + a.width / 2, a.y + 20, { steps: 3 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * y, { steps: 15 });
  await page.mouse.up();
}

/**
 * Waits until a card taken with Space is picked up. dnd-kit listens to the
 * arrows from a setTimeout(0) after the pick-up, which can come after React
 * shows the announcement: an arrow pressed at once would be lost.
 */
async function pickedUp(page: Page, announcement: string) {
  await expect(page.locator('[id^="DndLiveRegion"]')).toHaveText(announcement);
  await page.waitForTimeout(50);
}

test('moves a card down its list; the order survives a reload', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  await drag(page, card(page, 'One'), card(page, 'Three'), 'bottom');
  await expect(cardsOf(page, 'To do')).toHaveText([/^Two/, /^Three/, /^One/]);
  await page.reload();
  await expect(cardsOf(page, 'To do')).toHaveText([/^Two/, /^Three/, /^One/]);
  // The drop opened nothing.
  await expect(page).not.toHaveURL(/card=/);
});

test('moves a card to another list', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await drag(page, card(page, 'Two'), card(page, 'Four'), 'top');
  await expect(cardsOf(page, 'In progress')).toHaveText([/^Two/, /^Four/]);
  await expect(cardsOf(page, 'To do')).toHaveText([/^One/, /^Three/]);
  await page.reload();
  await expect(cardsOf(page, 'In progress')).toHaveText([/^Two/, /^Four/]);
});

test('below a card of another list, a card is said and dropped after it', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  const live = page.locator('[id^="DndLiveRegion"]');
  const a = (await card(page, 'One').boundingBox())!;
  const b = (await card(page, 'Four').boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 10);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y + 30, { steps: 3 });
  // Straight to below Four's middle (the card's top under it).
  await page.mouse.move(b.x + 20, b.y + 50);
  await page.mouse.move(b.x + 22, b.y + 51);
  await expect(live).toHaveText('Card One: In progress, position 2 of 2.');
  await page.mouse.up();
  await expect(cardsOf(page, 'In progress')).toHaveText([/^Four/, /^One/]);
  await page.reload();
  await expect(cardsOf(page, 'In progress')).toHaveText([/^Four/, /^One/]);
});

test('moves a card to an empty list', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await drag(page, card(page, 'One'), list(page, 'Done'));
  await expect(cardsOf(page, 'Done')).toHaveText([/^One/]);
  await page.reload();
  await expect(cardsOf(page, 'Done')).toHaveText([/^One/]);
});

test('moves a card with the keyboard', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await card(page, 'One').focus();
  const live = page.locator('[id^="DndLiveRegion"]');
  await page.keyboard.press('Space');
  await pickedUp(page, 'Card One: To do, position 1 of 3.');
  await page.keyboard.press('ArrowDown');
  await expect(live).toHaveText('Card One: To do, position 2 of 3.');
  await page.keyboard.press('Space');
  await expect(live).toHaveText('Card One dropped in To do, position 2 of 3.');
  await expect(cardsOf(page, 'To do')).toHaveText([/^Two/, /^One/, /^Three/]);
  await expect(page).not.toHaveURL(/card=/);
  await page.reload();
  await expect(cardsOf(page, 'To do')).toHaveText([/^Two/, /^One/, /^Three/]);
});

test('moves a card to the next list with the keyboard', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await card(page, 'Three').focus();
  const live = page.locator('[id^="DndLiveRegion"]');
  await page.keyboard.press('Space');
  await pickedUp(page, 'Card Three: To do, position 3 of 3.');
  await page.keyboard.press('ArrowRight');
  await expect(live).toHaveText('Card Three: In progress, position 1 of 2.');
  await page.keyboard.press('Space');
  await expect(cardsOf(page, 'In progress')).toHaveText([/^Three/, /^Four/]);
  await page.reload();
  await expect(cardsOf(page, 'To do')).toHaveText([/^One/, /^Two/]);
});

test('moves a list by its header', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await drag(
    page,
    list(page, 'To do').getByRole('heading'),
    list(page, 'Done'),
  );
  await expect(titles(page)).toHaveText(['In progress', 'Done', 'To do']);
  await page.reload();
  await expect(titles(page)).toHaveText(['In progress', 'Done', 'To do']);
});

test('Escape cancels a drag', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  const moves: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH') moves.push(request.url());
  });
  const a = (await card(page, 'One').boundingBox())!;
  const b = (await card(page, 'Four').boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 10);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y + 30, { steps: 3 });
  await page.mouse.move(b.x + 20, b.y + 10, { steps: 10 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(cardsOf(page, 'To do')).toHaveText([/^One/, /^Two/, /^Three/]);
  await expect(cardsOf(page, 'In progress')).toHaveText([/^Four/]);
  expect(moves).toEqual([]);
});

test('a click still opens the card, and the list menu', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await card(page, 'Two').click();
  await expect(page.getByRole('dialog', { name: 'Two' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page
    .getByRole('button', { name: 'Actions for list In progress' })
    .click();
  await expect(page.getByRole('menu')).toBeVisible();
});

test('with a filter, a card dropped above a shown one goes right before it', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  // "r": Three and Four show; One and Two, hidden, stay above Three.
  const filter = page.getByRole('searchbox', { name: 'Filter cards' });
  await filter.fill('r');
  await expect(cardsOf(page, 'To do')).toHaveText([/^Three/]);
  await drag(page, card(page, 'Four'), card(page, 'Three'), 'top');
  await expect(cardsOf(page, 'To do')).toHaveText([/^Four/, /^Three/]);
  await filter.fill('');
  await expect(cardsOf(page, 'To do')).toHaveText([
    /^One/,
    /^Two/,
    /^Four/,
    /^Three/,
  ]);
  await page.reload();
  await expect(cardsOf(page, 'To do')).toHaveText([
    /^One/,
    /^Two/,
    /^Four/,
    /^Three/,
  ]);
});

test('a collapsed list stays so after a reload, takes a card dropped on it at its end, and still moves', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  await page.getByRole('button', { name: 'Collapse list In progress' }).click();
  const strip = page.getByRole('button', { name: 'Expand list In progress' });
  await expect(strip).toBeFocused();
  // Narrower than an open list, as tall as the tallest.
  const stripBox = (await list(page, 'In progress').boundingBox())!;
  const tallest = (await list(page, 'To do').boundingBox())!;
  expect(stripBox.width).toBeLessThan(60);
  expect(stripBox.height).toBeGreaterThanOrEqual(tallest.height);

  await page.reload();
  await expect(strip).toBeVisible();

  // A card dropped on the strip goes to the end of the list.
  await drag(page, card(page, 'One'), list(page, 'In progress'));
  await expect(list(page, 'In progress')).toContainText('2');
  // dnd-kit swallows any click for 50 ms after a drop.
  await page.waitForTimeout(100);
  await strip.click();
  await expect(cardsOf(page, 'In progress')).toHaveText(['Four', 'One']);
  await page.reload();
  await expect(cardsOf(page, 'In progress')).toHaveText(['Four', 'One']);

  // Collapsed, it still moves by its strip.
  await page.getByRole('button', { name: 'Collapse list In progress' }).click();
  await drag(page, list(page, 'In progress'), list(page, 'To do'), 'middle');
  await expect(titles(page)).toHaveText(['In progress', 'To do', 'Done']);
});

test('on a phone, a list collapsed or opened stays in sight', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 700 });
  await signUp(page);
  await openBoard(page);
  const inSight = async (locator: Locator) => {
    const box = (await locator.boundingBox())!;
    return box.x >= 0 && box.x + box.width <= 390;
  };
  await page.getByRole('button', { name: 'Collapse list In progress' }).click();
  const strip = page.getByRole('button', { name: 'Expand list In progress' });
  await expect.poll(() => inSight(strip)).toBe(true);
  await strip.click();
  await expect
    .poll(() =>
      inSight(page.getByRole('button', { name: 'Collapse list In progress' })),
    )
    .toBe(true);
});
