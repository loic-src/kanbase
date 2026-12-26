import { expect, test } from '@playwright/test';
import { appPage, shareBoard } from './support';

// Each waits for a check or two: side by side, they take no longer than one.
test.describe.configure({ mode: 'parallel' });

/** Later than a check (every 5 s), without loading the page again. */
const SOON = { timeout: 10_000 };

test('a card added by one shows for the other', async ({ page, browser }) => {
  const { boardId, grace } = await shareBoard(browser, page);
  await page.goto(`/boards/${boardId}`);
  await grace.goto(`/boards/${boardId}`);
  await expect(appPage(page).getByText('Send the quote')).toBeVisible();

  await grace.getByRole('button', { name: 'Add a card' }).first().click();
  await grace.keyboard.type('Call the printer');
  await grace.keyboard.press('Enter');

  await expect(appPage(page).getByText('Call the printer')).toBeVisible(SOON);
});

test('what is being typed stays while the board changes', async ({
  page,
  browser,
}) => {
  const { boardId, cardId, grace } = await shareBoard(browser, page);
  await page.goto(`/boards/${boardId}?card=${cardId}`);
  await page.getByRole('button', { name: 'Add a description…' }).click();
  const editor = page.locator('[contenteditable="true"]');
  await expect(editor).toBeFocused();
  await page.keyboard.type('Before noon, ');

  const answer = await grace.request.patch(`/api/cards/${cardId}`, {
    data: {
      title: 'Send both quotes',
      description: {
        type: 'doc',
        content: [
          { type: 'paragraph', content: [{ type: 'text', text: 'Theirs' }] },
        ],
      },
    },
  });
  expect(answer.ok()).toBe(true);

  await expect(
    page.getByRole('dialog', { name: 'Send both quotes' }),
  ).toBeVisible(SOON);
  await expect(editor).toBeFocused();
  await page.keyboard.type('please');
  await expect(editor).toHaveText('Before noon, please');
});

test('a removed editor sees “not found”, and the board leaves the sidebar', async ({
  page,
  browser,
}) => {
  const { boardId, grace } = await shareBoard(browser, page);
  await grace.goto(`/boards/${boardId}`);
  const link = grace.getByRole('link', { name: 'Launch' });
  await expect(link).toBeVisible();

  const { id } = (await (await grace.request.get('/api/auth/me')).json()) as {
    id: string;
  };
  const answer = await page.request.delete(
    `/api/boards/${boardId}/members/${id}`,
  );
  expect(answer.ok()).toBe(true);

  await expect(
    grace.getByText('This board is no longer available'),
  ).toBeVisible(SOON);
  await expect(link).toHaveCount(0);
});
