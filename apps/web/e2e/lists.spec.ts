import { expect, test, type Page } from '@playwright/test';
import { signUp } from './support';

/** An empty board "Launch" (its three default lists), opened. */
async function openNewBoard(page: Page) {
  const response = await page.request.post('/api/boards', {
    data: { title: 'Launch', locale: 'en' },
  });
  expect(response.ok()).toBe(true);
  const { id } = (await response.json()) as { id: string };
  await page.goto(`/boards/${id}`);
  await expect(
    page.getByRole('heading', { level: 1, name: 'Launch' }),
  ).toBeVisible();
}

const list = (page: Page, title: string) =>
  page.getByRole('region', { name: title });
const titles = (page: Page) => page.getByRole('heading', { level: 2 });
const listMenu = (page: Page, title: string) =>
  page.getByRole('button', { name: `Actions for list ${title}` }).click();

test('adds cards one after the other, and a list', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);

  const todo = list(page, 'To do');
  await todo.getByRole('button', { name: 'Add a card' }).click();
  const field = todo.getByRole('textbox', { name: 'Card title' });
  await field.fill('Write the press release');
  await field.press('Enter');
  await expect(field).toHaveValue('');
  await field.fill('Book the room');
  await field.press('Enter');
  await expect(todo.getByRole('listitem')).toHaveText([
    /Write the press release/,
    /Book the room/,
  ]);
  await field.press('Escape');
  await expect(field).toBeHidden();

  await page.getByRole('button', { name: 'Add a list' }).click();
  const name = page.getByRole('textbox', { name: 'List name' });
  await name.fill('Testing');
  await name.press('Enter');
  await expect(titles(page)).toHaveText([
    'To do',
    'In progress',
    'Done',
    'Testing',
  ]);
  await expect(name).toBeFocused();
});

test('a long list scrolls on its own, its last card in sight', async ({
  page,
}) => {
  await signUp(page);
  await openNewBoard(page);

  const todo = list(page, 'To do');
  await todo.getByRole('button', { name: 'Add a card' }).click();
  const field = todo.getByRole('textbox', { name: 'Card title' });
  for (let i = 1; i <= 14; i++) {
    await field.fill(`Card ${i}`);
    await field.press('Enter');
    await expect(todo.getByRole('listitem')).toHaveCount(i);
  }
  await expect(todo.getByRole('link', { name: 'Card 14' })).toBeInViewport();
  await expect(
    todo.getByRole('link', { name: 'Card 1', exact: true }),
  ).not.toBeInViewport();
  await field.press('Escape');

  await todo.getByRole('list').evaluate((cards) => cards.scrollTo(0, 0));
  await expect(
    todo.getByRole('button', { name: 'Add a card' }),
  ).toBeInViewport();
  await expect(todo.getByRole('heading', { name: 'To do' })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test('renames, moves and deletes lists', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);

  await listMenu(page, 'In progress');
  await page.getByRole('menuitem', { name: 'Rename…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Rename list' });
  await dialog.getByLabel('Name').fill('In review');
  await dialog.getByLabel('Name').press('Enter');
  await expect(dialog).toBeHidden();
  await expect(titles(page)).toHaveText(['To do', 'In review', 'Done']);

  await listMenu(page, 'Done');
  await page.getByRole('menuitem', { name: 'Move left' }).click();
  // The menu stays open to move again; it hides the rest of the page from
  // assistive technologies until closed.
  await page.keyboard.press('Escape');
  await expect(titles(page)).toHaveText(['To do', 'Done', 'In review']);
  await page.reload();
  await expect(titles(page)).toHaveText(['To do', 'Done', 'In review']);

  // Empty: gone at once.
  await listMenu(page, 'Done');
  await page.getByRole('menuitem', { name: 'Delete list' }).click();
  await expect(titles(page)).toHaveText(['To do', 'In review']);

  // With cards: asks first.
  const todo = list(page, 'To do');
  await todo.getByRole('button', { name: 'Add a card' }).click();
  const field = todo.getByRole('textbox', { name: 'Card title' });
  await field.fill('Quote');
  await field.press('Enter');
  await expect(todo.getByRole('listitem')).toHaveCount(1);
  await field.press('Escape');
  await listMenu(page, 'To do');
  await page.getByRole('menuitem', { name: 'Delete list' }).click();
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Its card will be deleted for good');
  await confirm.getByRole('button', { name: 'Delete list' }).click();
  await expect(titles(page)).toHaveText(['In review']);
});

test('reports a network failure in a toast, then retries', async ({ page }) => {
  await signUp(page);
  await openNewBoard(page);
  await page.route('**/api/cards', (route) => route.abort());

  const todo = list(page, 'To do');
  await todo.getByRole('button', { name: 'Add a card' }).click();
  const field = todo.getByRole('textbox', { name: 'Card title' });
  await field.fill('Quote');
  await field.press('Enter');
  // Next has its own alert (the route announcer): find the toast by its text.
  const toast = page
    .getByRole('alert')
    .filter({ hasText: 'The card couldn’t be added.' });
  await expect(toast).toBeVisible();
  await expect(field).toHaveValue('Quote');

  await page.unroute('**/api/cards');
  await toast.getByRole('button', { name: 'Retry' }).click();
  await expect(todo.getByRole('listitem')).toHaveText([/Quote/]);
  await expect(toast).toBeHidden();
});

test('a list keeps the color chosen in its menu when it moves', async ({
  page,
}) => {
  await signUp(page);
  await openNewBoard(page);

  await listMenu(page, 'In progress');
  await page.getByRole('menuitem', { name: /^Color/ }).click();
  await expect(page.getByRole('menuitemradio', { name: 'Red' })).toBeFocused();
  await page.getByRole('menuitemradio', { name: 'Green' }).click();
  await expect(page.getByRole('menuitem', { name: /^Color/ })).toContainText(
    'Green',
  );
  // The menu hides the rest of the page from assistive technologies.
  await expect(
    page.getByRole('region', { name: 'In progress', includeHidden: true }),
  ).toHaveAttribute('style', /--list-6/);

  await page.getByRole('menuitem', { name: 'Move right' }).click();
  await page.keyboard.press('Escape');
  await expect(titles(page)).toHaveText(['To do', 'Done', 'In progress']);
  await page.reload();
  await expect(list(page, 'In progress')).toHaveAttribute('style', /--list-6/);
  await expect(list(page, 'Done')).toHaveAttribute('style', /--list-3/);
});

test('a list marked as done no longer flags its overdue cards', async ({
  page,
}) => {
  await signUp(page);
  await openNewBoard(page);
  const todo = list(page, 'To do');
  await todo.getByRole('button', { name: 'Add a card' }).click();
  const field = todo.getByRole('textbox', { name: 'Card title' });
  await field.fill('Quote');
  await field.press('Enter');
  const card = todo.getByRole('listitem');
  await expect(card).toHaveText(/Quote/);
  const id = await card.getByRole('link').getAttribute('data-card-id');
  const response = await page.request.patch(`/api/cards/${id}`, {
    data: { dueDate: '2026-01-05T12:00:00.000Z' },
  });
  expect(response.ok()).toBe(true);
  await page.reload();
  await expect(card).toContainText('Overdue:');

  const choose = async (status: string) => {
    await listMenu(page, 'To do');
    await page.getByRole('menuitem', { name: /^Status/ }).click();
    const saved = page.waitForResponse(
      (answer) => answer.request().method() === 'PATCH',
    );
    await page
      .getByRole('menuitemradio', { name: status, exact: true })
      .click();
    expect((await saved).ok()).toBe(true);
    await page.keyboard.press('Escape');
  };
  await choose('Done');
  await expect(card).toContainText('Due:');
  await page.reload();
  await expect(card).toContainText('Due:');

  await choose('Not done');
  await expect(card).toContainText('Overdue:');
});

test('on a phone, the menu and the board follow a list moved from its menu', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  await openNewBoard(page);
  await listMenu(page, 'To do');
  const menu = page.getByRole('menu');
  const right = page.getByRole('menuitem', { name: 'Move right' });
  // The open menu hides the rest of the page from assistive technologies.
  const trigger = page.getByRole('button', {
    name: 'Actions for list To do',
    includeHidden: true,
  });
  const shownTitles = page.getByRole('heading', {
    level: 2,
    includeHidden: true,
  });
  for (const order of [
    ['In progress', 'To do', 'Done'],
    ['In progress', 'Done', 'To do'],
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
