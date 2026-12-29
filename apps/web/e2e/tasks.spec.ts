import { expect, test } from '@playwright/test';
import { appPage, post, signUp } from './support';

/** Today in the app's time zone, stored as the app does: at noon UTC. */
const today = () =>
  `${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format()}T12:00:00.000Z`;

test('finds a task due today, opens it, and finishes it', async ({ page }) => {
  await signUp(page);
  const { id } = await post<{ id: string }>(page.request, '/boards', {
    title: 'Launch',
    locale: 'en',
  });
  const { lists } = (await (
    await page.request.get(`/api/boards/${id}`)
  ).json()) as { lists: { id: string }[] };
  const card = await post<{ id: string }>(page.request, '/cards', {
    listId: lists[0]!.id,
    title: 'Send the quote',
  });
  const saved = await page.request.patch(`/api/cards/${card.id}`, {
    data: { dueDate: today() },
  });
  expect(saved.ok()).toBe(true);

  await page.reload();
  const link = page
    .getByRole('navigation', { name: 'Navigation' })
    .getByRole('link', { name: /^My tasks/ });
  await expect(link).toHaveText('My tasks1');
  await link.click();
  await expect(page).toHaveURL('/tasks');
  await expect(page).toHaveTitle('My tasks · Kanbase');

  // The choice is in the address: the Back button finds it again.
  const dated = page.getByRole('button', { name: /^With a date/ });
  await dated.click();
  await expect(page).toHaveURL('/tasks?view=dated');
  await expect(dated).toHaveAttribute('aria-pressed', 'true');

  // Anywhere on the row, even on the list's slab.
  const slab = (await page
    .getByRole('region', { name: 'Today' })
    .locator('.list-slab')
    .boundingBox())!;
  await page.mouse.click(slab.x + 8, slab.y + 6);
  await expect(page).toHaveURL(`/boards/${id}?card=${card.id}`);
  const modal = page.getByRole('dialog', { name: 'Send the quote' });
  await expect(modal).toBeVisible();
  await page.goBack();
  await expect(dated).toHaveAttribute('aria-pressed', 'true');
  await page.goForward();
  await expect(modal).toBeVisible();

  await modal.getByRole('button', { name: /^List/ }).click();
  await page.getByRole('menuitemradio', { name: 'Done' }).click();
  await modal.getByRole('button', { name: 'Close' }).click();
  await expect(modal).toBeHidden();

  // Finished: no longer counted, nor listed.
  await expect(link).toHaveText('My tasks');
  await link.click();
  await expect(
    appPage(page).getByRole('heading', { name: 'Nothing to do' }),
  ).toBeVisible();
});
