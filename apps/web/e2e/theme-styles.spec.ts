import { expect, test, type Page } from '@playwright/test';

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
