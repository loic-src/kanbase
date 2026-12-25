import {
  expect,
  test,
  type APIRequestContext,
  type Browser,
  type Page,
} from '@playwright/test';
import { appPage, linkSentTo, signUp, uniqueEmail } from './support';

// Each waits for a check or two: side by side, they take no longer than one.
test.describe.configure({ mode: 'parallel' });

/** Later than a check (every 5 s), without loading the page again. */
const SOON = { timeout: 10_000 };

const tokenOf = (link: string) => new URL(link).hash.replace('#token=', '');

async function post<T>(
  request: APIRequestContext,
  path: string,
  data?: object,
): Promise<T> {
  const answer = await request.post(`/api${path}`, { data });
  expect(answer.ok()).toBe(true);
  return (await answer.json()) as T;
}

/** Ada's board with one card, open in her browser; Grace has joined it. */
async function shareBoard(browser: Browser, ada: Page) {
  const [adaEmail, graceEmail] = [uniqueEmail(), uniqueEmail()];
  await signUp(ada, adaEmail);
  // The welcome email has one too, but they stop after ten sign-ups an hour
  // from one address, which the whole suite goes past.
  const asked = await ada.request.post('/api/auth/email/confirmation');
  expect(asked.ok()).toBe(true);
  await post(ada.request, '/auth/email/confirm', {
    token: tokenOf(await linkSentTo(ada.request, adaEmail, '/confirm-email')),
  });
  const { id } = await post<{ id: string }>(ada.request, '/boards', {
    title: 'Launch',
    locale: 'en',
  });
  const { lists } = (await (
    await ada.request.get(`/api/boards/${id}`)
  ).json()) as { lists: { id: string }[] };
  const card = await post<{ id: string }>(ada.request, '/cards', {
    listId: lists[0]!.id,
    title: 'Send the quote',
  });
  await post(ada.request, `/boards/${id}/invitations`, { email: graceEmail });

  const context = await browser.newContext();
  const grace = await context.newPage();
  await signUp(grace, graceEmail);
  await post(grace.request, '/invitations/link/accept', {
    token: tokenOf(await linkSentTo(ada.request, graceEmail, '/invitation')),
  });
  return { boardId: id, listId: lists[0]!.id, cardId: card.id, grace };
}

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

  await expect(grace.getByText('Board not found')).toBeVisible(SOON);
  await expect(link).toHaveCount(0);
});
