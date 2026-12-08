import { expect, test } from '@playwright/test';

test('shows the temporary home page', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Kanbase');
  await expect(page.getByText('Kanbase arrive bientôt.')).toBeVisible();
});

test('hydrates without console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
});

test('loads and uses Plus Jakarta Sans', async ({ page }) => {
  await page.goto('/');
  const font = await page.evaluate(
    () => getComputedStyle(document.body).fontFamily,
  );
  expect(font).toContain('Plus Jakarta Sans');
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].some(
      (face) =>
        face.family.includes('Plus Jakarta Sans') && face.status === 'loaded',
    );
  });
  expect(loaded).toBe(true);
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

test('relays a POST, its session cookie and the next request', async ({
  request,
}) => {
  const email = `relay-${Date.now()}@example.com`;
  const register = await request.post('/api/auth/register', {
    data: {
      email,
      password: 'correct-horse-battery',
      firstName: 'Ada',
      lastName: 'Lovelace',
    },
  });
  expect(register.status()).toBe(201);
  expect(register.headers()['set-cookie']).toContain('access_token=');

  // The request context keeps the cookie, as the browser would.
  const me = await request.get('/api/auth/me');
  expect(me.status()).toBe(200);
  expect(await me.json()).toMatchObject({ email, firstName: 'Ada' });
});
