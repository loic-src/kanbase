import { expect, test } from '@playwright/test';
import { signUp } from './support';

test('shows the landing page, with its board, to a visitor', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Kanbase');
  await expect(
    page.getByRole('heading', {
      level: 1,
      name: 'Vos projets, une carte à la fois.',
    }),
  ).toBeVisible();
  const shot = page.getByRole('img', { name: /^Un tableau Kanbase/ }).first();
  await expect(shot).toBeVisible();
  // Loaded, not a broken picture.
  expect(
    await shot.evaluate((img: HTMLImageElement) => img.naturalWidth),
  ).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Créer un compte' }).click();
  await expect(page).toHaveURL('/signup');
});

test('sends a signed-in visitor of the landing page to the boards', async ({
  page,
}) => {
  await signUp(page);
  await page.goto('/');
  await expect(page).toHaveURL('/boards');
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

// The mark in the landing page's bar, one drawing per theme.
const lightLogo = 'header img[src="/logo-light.svg"]';
const darkLogo = 'header img[src="/logo-dark.svg"]';

test('shows the light logo only in the light theme', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator(lightLogo)).toBeVisible();
  await expect(page.locator(darkLogo)).toBeHidden();
});

test('paints the dot grid behind the sign-in page', async ({ page }) => {
  await page.goto('/login');
  const image = await page
    .locator('main')
    .evaluate((main) => getComputedStyle(main).backgroundImage);
  expect(image).toContain('radial-gradient');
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

  test('shows the dark logo only in the dark theme', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator(darkLogo)).toBeVisible();
    await expect(page.locator(lightLogo)).toBeHidden();
  });

  test('shows the light logo for a stored light preference', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem('kanbase-theme', 'light'),
    );
    await page.goto('/');
    await expect(page.locator(lightLogo)).toBeVisible();
    await expect(page.locator(darkLogo)).toBeHidden();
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

test('on a phone, the landing page fits the screen, its board still legible', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  const signUpLink = (await page
    .getByRole('link', { name: 'Créer un compte' })
    .boundingBox())!;
  expect(signUpLink.x + signUpLink.width).toBeLessThanOrEqual(390);
  // Shown at least at 640 px wide (cropped), not shrunk to the screen.
  const shot = page.getByRole('img', { name: /^Un tableau Kanbase/ }).first();
  expect((await shot.boundingBox())!.width).toBeGreaterThanOrEqual(640);
});

for (const [width, height] of [
  [375, 667],
  [1280, 720],
] as const) {
  for (const locale of ['fr', 'en'] as const) {
    test(`the landing page's board stays in sight at ${width}×${height}, ${locale}`, async ({
      page,
      baseURL,
    }) => {
      await page
        .context()
        .addCookies([{ name: 'kanbase-locale', value: locale, url: baseURL }]);
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const shot = page.locator('figure');
      // At least 320 px of it, however much room the pitch takes.
      expect((await shot.boundingBox())!.height).toBeGreaterThanOrEqual(320);
    });
  }
}
