import type { BoardDetail } from '@kanbase/shared';
import { expect, test, type Page } from '@playwright/test';
import { post, signUp } from './support';

const bodyStyle = (page: Page) =>
  page.evaluate(() => {
    const style = getComputedStyle(document.body);
    return { background: style.backgroundColor, color: style.color };
  });

test('light theme paints the page with the light tokens', async ({ page }) => {
  await page.goto('/');
  expect(await bodyStyle(page)).toEqual({
    background: 'rgb(244, 244, 242)',
    color: 'rgb(23, 23, 28)',
  });
});

test.describe('with a dark system theme', () => {
  test.use({ colorScheme: 'dark' });

  test('dark theme paints the page with the dark tokens', async ({ page }) => {
    await page.goto('/');
    expect((await bodyStyle(page)).background).toBe('rgb(18, 18, 20)');
  });

  test('a stored light preference wins over a dark system', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem('kanbase-theme', 'light'),
    );
    await page.goto('/');
    expect((await bodyStyle(page)).background).toBe('rgb(244, 244, 242)');
  });
});

test('nothing slides on a board when less motion is asked', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await signUp(page);
  const { id } = await post<{ id: string }>(page.request, '/boards', {
    title: 'Freelance',
  });
  const board = await page.request.get(`/api/boards/${id}`);
  const { lists } = (await board.json()) as BoardDetail;
  await post(page.request, '/cards', {
    listId: lists[0]!.id,
    title: 'Call Ada',
  });
  await page.goto(`/boards/${id}`);
  await expect(page.getByRole('link', { name: 'Call Ada' })).toBeVisible();
  // The rail, whose badges move too.
  await page.getByRole('button', { name: 'Collapse the sidebar' }).click();
  await expect(
    page.getByRole('button', { name: 'Expand the sidebar' }),
  ).toBeVisible();

  const sliding = () =>
    page.evaluate(() =>
      [...document.body.querySelectorAll('*')]
        .filter((element) => {
          const style = getComputedStyle(element);
          return (
            style.transitionProperty !== 'none' &&
            style.transitionDuration.split(', ').some((d) => parseFloat(d) > 0)
          );
        })
        .map((element) => element.outerHTML.slice(0, 120)),
    );
  expect(await sliding()).toEqual([]);
  // The primary button of a form.
  await page.getByRole('button', { name: 'New board' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(await sliding()).toEqual([]);
});

test('a card on a board lifts as a tile does, not at once', async ({
  page,
}) => {
  await signUp(page);
  const { id } = await post<{ id: string }>(page.request, '/boards', {
    title: 'Freelance',
  });
  const board = await page.request.get(`/api/boards/${id}`);
  const { lists } = (await board.json()) as BoardDetail;
  await post(page.request, '/cards', {
    listId: lists[0]!.id,
    title: 'Call Ada',
  });
  const moves = (name: string) =>
    page
      .locator('main li', { has: page.getByRole('link', { name }) })
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return [
          style.transitionProperty,
          style.transitionDuration.split(',')[0],
        ];
      });
  const same = ['translate, box-shadow, border-color', '0.18s'];
  await page.goto('/boards');
  await expect.poll(() => moves('Freelance')).toEqual(same);
  // dnd-kit writes its own transition on the card.
  await page.goto(`/boards/${id}`);
  await expect.poll(() => moves('Call Ada')).toEqual(same);
});
