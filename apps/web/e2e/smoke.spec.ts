import { expect, test } from '@playwright/test';

test('shows the temporary home page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Kanbase');
  await expect(page.getByText('Kanbase arrive bientôt.')).toBeVisible();
});

test('uses Plus Jakarta Sans', async ({ page }) => {
  await page.goto('/');
  const font = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  );
  expect(font).toContain('Plus Jakarta Sans');
});

test.describe('with a dark system theme', () => {
  test.use({ colorScheme: 'dark' });

  test('follows the system', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  });

  test('keeps a stored light preference', async ({ page }) => {
    await page.addInitScript(() =>
      localStorage.setItem('kanbase-theme', 'light'),
    );
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  });
});

test('relays /api to the API, which reaches its database', async ({
  request,
}) => {
  const response = await request.get('/api/health');
  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({
    status: 'ok',
    database: 'up',
  });
});
