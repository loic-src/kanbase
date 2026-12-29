import { expect, test } from '@playwright/test';
import { appPage, post, signUp } from './support';

/** Today in the app's time zone, stored as the app does: at noon UTC. */
const today = () =>
  `${new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format()}T12:00:00.000Z`;

test('finds a card due today, opens it, and finishes it', async ({ page }) => {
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
  const dated = await page.request.patch(`/api/cards/${card.id}`, {
    data: { dueDate: today() },
  });
  expect(dated.ok()).toBe(true);

  await page.reload();
  const link = page
    .getByRole('navigation', { name: 'Navigation' })
    .getByRole('link', { name: /^Due soon/ });
  await expect(link).toHaveText('Due soon1');
  await link.click();
  await expect(page).toHaveURL('/due');
  await expect(page).toHaveTitle('Due soon · Kanbase');

  // Anywhere on the row, even on the list's slab.
  const slab = (await page
    .getByRole('region', { name: 'Today' })
    .locator('.list-slab')
    .boundingBox())!;
  await page.mouse.click(slab.x + 8, slab.y + 6);
  await expect(page).toHaveURL(`/boards/${id}?card=${card.id}`);
  const modal = page.getByRole('dialog', { name: 'Send the quote' });
  await expect(modal).toBeVisible();

  await modal.getByRole('button', { name: /^List/ }).click();
  await page.getByRole('menuitemradio', { name: 'Done' }).click();
  await modal.getByRole('button', { name: 'Close' }).click();
  await expect(modal).toBeHidden();

  // Finished: no longer counted, nor listed.
  await expect(link).toHaveText('Due soon');
  await link.click();
  await expect(
    appPage(page).getByRole('heading', { name: 'Nothing due soon' }),
  ).toBeVisible();
});
