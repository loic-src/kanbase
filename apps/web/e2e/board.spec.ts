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
 * A board "Studio website" with, in "To do": a HIGH card with a past
 * due date, a description and a checklist 1/2, a LOW card, and an archived
 * card; in "In progress": a MEDIUM card and a card with no priority.
 */
async function seedBoard(page: Page): Promise<string> {
  const { id } = await call<{ id: string }>(page, 'post', '/boards', {
    title: 'Studio website',
    description: 'Gallery, pricing, contact.',
    locale: 'en',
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
  const quote = await card(todo!.id, 'Send the quote', {
    priority: 'HIGH',
    dueDate: '2020-01-02T10:00:00.000Z',
    description: {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'With the pricing.' }],
        },
      ],
    },
  });
  const first = await call<{ id: string }>(
    page,
    'post',
    `/cards/${quote}/checklist`,
    { text: 'Estimate' },
  );
  await call(page, 'post', `/cards/${quote}/checklist`, { text: 'Send' });
  await call(page, 'patch', `/checklist/${first.id}`, { done: true });
  await card(todo!.id, 'Choose the web host', { priority: 'LOW' });
  await card(todo!.id, 'Old idea', { archived: true });
  await card(doing!.id, 'Gallery mockup', { priority: 'MEDIUM' });
  await card(doing!.id, 'Prepare the photos', {});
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
    .getByRole('link', { name: 'Studio website' })
    .click();

  await expect(
    page.getByRole('heading', { level: 1, name: 'Studio website' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('Studio website · Kanbase');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'To do',
    'In progress',
    'Done',
  ]);
  const todo = list(page, 'To do');
  const quote = todo
    .getByRole('listitem')
    .filter({ hasText: 'Send the quote' });
  await expect(quote).toContainText('High');
  await expect(quote).toContainText('Overdue · Jan 2, 2020');
  await expect(quote).toContainText('1/2');
  await expect(quote).toContainText('Has a description');
  await expect(todo).not.toContainText('Old idea');
  await expect(todo.getByRole('listitem')).toHaveCount(2);
  // No priority: no badge, nor any details line, only the title.
  await expect(
    list(page, 'In progress')
      .getByRole('listitem')
      .filter({ hasText: 'Prepare the photos' }),
  ).toHaveText('Prepare the photos');
});

test('names the tab after the board, back and forth', async ({ page }) => {
  await signUp(page);
  await seedBoard(page);
  await page.reload();
  const tile = page
    .getByRole('main')
    .getByRole('link', { name: 'Studio website' });
  const back = page
    .getByRole('navigation')
    .getByRole('link', { name: /^My boards/ });

  await tile.click();
  await expect(page).toHaveTitle('Studio website · Kanbase');
  await back.click();
  await expect(page).toHaveTitle('My boards · Kanbase');
  await tile.click();
  await expect(page).toHaveTitle('Studio website · Kanbase');
  // A single <title>: the page's metadata, not one of its own competing.
  await expect(page.locator('title')).toHaveCount(1);
});

test('filters the cards by text and priority', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  const filter = page.getByRole('searchbox', { name: 'Search cards' });
  await filter.fill('gallery');
  await expect(list(page, 'To do').getByRole('listitem')).toHaveCount(0);
  await expect(list(page, 'In progress').getByRole('listitem')).toHaveCount(1);
  await filter.press('Escape');

  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  const priority = page.getByRole('group', { name: 'Priority' });
  await priority.getByRole('button', { name: 'Low' }).click();
  await expect(list(page, 'To do').getByRole('listitem')).toHaveText([
    /Choose the web host/,
  ]);
  await expect(list(page, 'In progress').getByRole('listitem')).toHaveCount(0);

  // Both: the card without priority shows under none of them.
  await priority.getByRole('button', { name: 'Medium' }).click();
  await expect(list(page, 'To do').getByRole('listitem')).toHaveCount(1);
  await expect(list(page, 'In progress').getByRole('listitem')).toHaveText([
    /Gallery mockup/,
  ]);
});

test('shows why a card found by its description was found', async ({
  page,
}) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  const cards = list(page, 'To do').getByRole('listitem');
  const card = cards.filter({ hasText: 'Send the quote' });
  await expect(card).not.toContainText('With the pricing.');
  await page.getByRole('searchbox', { name: 'Search cards' }).fill('PRICING');
  await expect(cards).toHaveCount(1);
  await expect(card).toContainText('With the pricing.');
  await expect(card.locator('mark')).toHaveText('pricing');
});

test('edits the title and description from the page menu', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  await page
    .getByRole('button', { name: 'Actions for board Studio website' })
    .click();
  await page.getByRole('menuitem', { name: 'Edit…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Edit board' });
  await dialog.getByLabel('Title').fill('Lumière website');
  await dialog.getByLabel(/Description/).fill('Launch in late January.');
  await dialog.getByRole('button', { name: 'Save' }).click();

  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Lumière website' }),
  ).toBeVisible();
  await expect(page.getByText('Launch in late January.')).toBeVisible();
  await expect(page).toHaveTitle('Lumière website · Kanbase');
  await expect(
    page.getByRole('button', { name: 'Actions for board Lumière website' }),
  ).toBeFocused();
  await page.reload();
  await expect(page.getByText('Launch in late January.')).toBeVisible();
});

test('the filters sit beside the description, below the title, however long it is', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signUp(page);
  const { id } = (await (
    await page.request.post('/api/boards', {
      data: { title: 'Studio website', description: 'Gallery. '.repeat(31) },
    })
  ).json()) as { id: string };
  await page.goto(`/boards/${id}`);

  const filter = (await page
    .getByRole('searchbox', { name: 'Search cards' })
    .boundingBox())!;
  const title = (await page.getByRole('heading', { level: 1 }).boundingBox())!;
  const description = (await page
    .getByText('Gallery. Gallery.')
    .boundingBox())!;
  expect(filter.y).toBeGreaterThanOrEqual(title.y + title.height);
  // Level with its first line (20 px), not centered on it.
  expect(filter.y - description.y).toBeLessThanOrEqual(20);
  expect(filter.x).toBeGreaterThanOrEqual(description.x + description.width);
});

test('deletes the board from its page', async ({ page }) => {
  await signUp(page);
  const id = await seedBoard(page);
  await page.goto(`/boards/${id}`);

  await page
    .getByRole('button', { name: 'Actions for board Studio website' })
    .click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Delete board' })
    .click();

  await expect(page).toHaveURL('/boards');
  await expect(
    page.getByRole('heading', { name: 'Create your first board' }),
  ).toBeVisible();
  await expect(page).toHaveTitle('My boards · Kanbase');
  await expect(page.getByText('Board not found')).toHaveCount(0);
});

for (const id of ['not-a-uuid', '6f1c1a2e-4b7d-4c1e-9a43-2d1b3c4e5f60']) {
  test(`says a board is not found: ${id}`, async ({ page }) => {
    await signUp(page);
    await page.goto(`/boards/${id}`);
    await expect(
      page.getByRole('heading', { name: 'Board not found' }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Back to my boards' }).click();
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

test('cuts a long description at two lines, shown in full on request', async ({
  page,
}) => {
  await signUp(page);
  const { id } = await call<{ id: string }>(page, 'post', '/boards', {
    title: 'Studio website',
    description: 'Gallery, pricing, contact.',
    locale: 'en',
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/boards/${id}`);
  const description = page.getByText('Gallery, pricing, contact.');
  const more = page.getByRole('button', { name: 'Show more' });
  const less = page.getByRole('button', { name: 'Show less' });
  await expect(description).toBeVisible();
  await expect(more).toBeHidden();

  // Longer, the lists stay as near as with two lines, until it is opened.
  await call(page, 'patch', `/boards/${id}`, {
    description: `Gallery, pricing, contact. ${'A few more words. '.repeat(14)}`,
  });
  await page.reload();
  await expect(more).toHaveAttribute('aria-expanded', 'false');
  const filter = page.getByRole('searchbox', { name: 'Search cards' });
  const top = async () => (await filter.boundingBox())!.y;
  const cut = await top();
  // From the keyboard: the focus stays on the button.
  await more.press('Enter');
  await expect(less).toBeFocused();
  expect(await top()).toBeGreaterThan(cut + 40);
  await less.press('Enter');
  await expect(more).toBeFocused();
  expect(await top()).toBe(cut);
});
