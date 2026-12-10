import { expect, test, type Locator, type Page } from '@playwright/test';
import { signUp } from './support';

type Board = { id: string; lists: { id: string; title: string }[] };

/**
 * A board « Lancement »: « À faire » holds Un, Deux, Trois (Deux high
 * priority), « En cours » holds Quatre; opened.
 */
async function openBoard(page: Page) {
  const created = await page.request.post('/api/boards', {
    data: { title: 'Lancement', locale: 'fr' },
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
  await add(todo!.id, 'Un');
  const two = await add(todo!.id, 'Deux');
  await page.request.patch(`/api/cards/${two.id}`, {
    data: { priority: 'HIGH' },
  });
  await add(todo!.id, 'Trois');
  await add(doing!.id, 'Quatre');
  await page.goto(`/boards/${id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lancement' }),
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
  await drag(page, card(page, 'Un'), card(page, 'Trois'), 'bottom');
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Deux/, /^Trois/, /^Un/]);
  await page.reload();
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Deux/, /^Trois/, /^Un/]);
  // The drop opened nothing.
  await expect(page).not.toHaveURL(/card=/);
});

test('moves a card to another list', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await drag(page, card(page, 'Deux'), card(page, 'Quatre'), 'top');
  await expect(cardsOf(page, 'En cours')).toHaveText([/^Deux/, /^Quatre/]);
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Un/, /^Trois/]);
  await page.reload();
  await expect(cardsOf(page, 'En cours')).toHaveText([/^Deux/, /^Quatre/]);
});

test('below a card of another list, a card is said and dropped after it', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  const live = page.locator('[id^="DndLiveRegion"]');
  const a = (await card(page, 'Un').boundingBox())!;
  const b = (await card(page, 'Quatre').boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 10);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y + 30, { steps: 3 });
  // Straight to below Quatre's middle (the card's top under it).
  await page.mouse.move(b.x + 20, b.y + 50);
  await page.mouse.move(b.x + 22, b.y + 51);
  await expect(live).toHaveText('Carte Un : En cours, position 2 sur 2.');
  await page.mouse.up();
  await expect(cardsOf(page, 'En cours')).toHaveText([/^Quatre/, /^Un/]);
  await page.reload();
  await expect(cardsOf(page, 'En cours')).toHaveText([/^Quatre/, /^Un/]);
});

test('moves a card to an empty list', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await drag(page, card(page, 'Un'), list(page, 'Terminé'));
  await expect(cardsOf(page, 'Terminé')).toHaveText([/^Un/]);
  await page.reload();
  await expect(cardsOf(page, 'Terminé')).toHaveText([/^Un/]);
});

test('moves a card with the keyboard', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await card(page, 'Un').focus();
  const live = page.locator('[id^="DndLiveRegion"]');
  await page.keyboard.press('Space');
  await pickedUp(page, 'Carte Un : À faire, position 1 sur 3.');
  await page.keyboard.press('ArrowDown');
  await expect(live).toHaveText('Carte Un : À faire, position 2 sur 3.');
  await page.keyboard.press('Space');
  await expect(live).toHaveText(
    'Carte Un posée dans À faire, position 2 sur 3.',
  );
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Deux/, /^Un/, /^Trois/]);
  await expect(page).not.toHaveURL(/card=/);
  await page.reload();
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Deux/, /^Un/, /^Trois/]);
});

test('moves a card to the next list with the keyboard', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await card(page, 'Trois').focus();
  const live = page.locator('[id^="DndLiveRegion"]');
  await page.keyboard.press('Space');
  await pickedUp(page, 'Carte Trois : À faire, position 3 sur 3.');
  await page.keyboard.press('ArrowRight');
  await expect(live).toHaveText('Carte Trois : En cours, position 1 sur 2.');
  await page.keyboard.press('Space');
  await expect(cardsOf(page, 'En cours')).toHaveText([/^Trois/, /^Quatre/]);
  await page.reload();
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Un/, /^Deux/]);
});

test('moves a list by its header', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await drag(
    page,
    list(page, 'À faire').getByRole('heading'),
    list(page, 'Terminé'),
  );
  await expect(titles(page)).toHaveText(['En cours', 'Terminé', 'À faire']);
  await page.reload();
  await expect(titles(page)).toHaveText(['En cours', 'Terminé', 'À faire']);
});

test('Escape cancels a drag', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  const moves: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'PATCH') moves.push(request.url());
  });
  const a = (await card(page, 'Un').boundingBox())!;
  const b = (await card(page, 'Quatre').boundingBox())!;
  await page.mouse.move(a.x + 20, a.y + 10);
  await page.mouse.down();
  await page.mouse.move(a.x + 20, a.y + 30, { steps: 3 });
  await page.mouse.move(b.x + 20, b.y + 10, { steps: 10 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Un/, /^Deux/, /^Trois/]);
  await expect(cardsOf(page, 'En cours')).toHaveText([/^Quatre/]);
  expect(moves).toEqual([]);
});

test('a click still opens the card, and the list menu', async ({ page }) => {
  await signUp(page);
  await openBoard(page);
  await card(page, 'Deux').click();
  await expect(page.getByRole('dialog', { name: 'Deux' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page
    .getByRole('button', { name: 'Actions de la liste En cours' })
    .click();
  await expect(page.getByRole('menu')).toBeVisible();
});

test('with a filter, a card dropped above a shown one goes right before it', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  // « r »: Trois and Quatre show; Un and Deux, hidden, stay above Trois.
  const filter = page.getByRole('searchbox', { name: 'Filtrer les cartes' });
  await filter.fill('r');
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Trois/]);
  await drag(page, card(page, 'Quatre'), card(page, 'Trois'), 'top');
  await expect(cardsOf(page, 'À faire')).toHaveText([/^Quatre/, /^Trois/]);
  await filter.fill('');
  await expect(cardsOf(page, 'À faire')).toHaveText([
    /^Un/,
    /^Deux/,
    /^Quatre/,
    /^Trois/,
  ]);
  await page.reload();
  await expect(cardsOf(page, 'À faire')).toHaveText([
    /^Un/,
    /^Deux/,
    /^Quatre/,
    /^Trois/,
  ]);
});

test('a collapsed list stays so after a reload, takes a card dropped on it at its end, and still moves', async ({
  page,
}) => {
  await signUp(page);
  await openBoard(page);
  await page.getByRole('button', { name: 'Replier la liste En cours' }).click();
  const strip = page.getByRole('button', { name: 'Déplier la liste En cours' });
  await expect(strip).toBeFocused();
  // Narrower than an open list, as tall as the tallest.
  const stripBox = (await list(page, 'En cours').boundingBox())!;
  const tallest = (await list(page, 'À faire').boundingBox())!;
  expect(stripBox.width).toBeLessThan(60);
  expect(stripBox.height).toBeGreaterThanOrEqual(tallest.height);

  await page.reload();
  await expect(strip).toBeVisible();

  // A card dropped on the strip goes to the end of the list.
  await drag(page, card(page, 'Un'), list(page, 'En cours'));
  await expect(list(page, 'En cours')).toContainText('2');
  // dnd-kit swallows any click for 50 ms after a drop.
  await page.waitForTimeout(100);
  await strip.click();
  await expect(cardsOf(page, 'En cours')).toHaveText(['Quatre', 'Un']);
  await page.reload();
  await expect(cardsOf(page, 'En cours')).toHaveText(['Quatre', 'Un']);

  // Collapsed, it still moves by its strip.
  await page.getByRole('button', { name: 'Replier la liste En cours' }).click();
  await drag(page, list(page, 'En cours'), list(page, 'À faire'), 'middle');
  await expect(titles(page)).toHaveText(['En cours', 'À faire', 'Terminé']);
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
  await page.getByRole('button', { name: 'Replier la liste En cours' }).click();
  const strip = page.getByRole('button', { name: 'Déplier la liste En cours' });
  await expect.poll(() => inSight(strip)).toBe(true);
  await strip.click();
  await expect
    .poll(() =>
      inSight(page.getByRole('button', { name: 'Replier la liste En cours' })),
    )
    .toBe(true);
});
